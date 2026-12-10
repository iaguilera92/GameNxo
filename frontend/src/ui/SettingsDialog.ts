import Phaser from 'phaser';
import { FONT } from './theme';
import { arcadeButton } from './modeButtons';
import { ONLINE_URL, getOnlineMode, setOnlineMode } from '../net/config';
import { disconnect } from '../net/NetClient';
import { DEV_COINS, DEV_LEVEL, isDevMode } from '../domain/devMode';
import { DEV_PASSWORD_MAX, checkDevPassword, startTutorialAt, writeDevMode } from '../domain/devMode';
import { askPassword } from './PasswordDialog';
import { MAX_LEVEL } from '../config';
import { isTutorialMatch } from '../domain/tutorialMatch';
import { RIVAL_OPTIONS, type RivalSetting, type ShakeLevel, getSettings, setSettings } from '../logic/Settings';
import { adsPrivacyAvailable, openAdsPrivacy } from '../ads/ads';
import { openBugReport } from './BugReportDialog';
import { showConfirm } from './ConfirmDialog';
import { authButtons, providerCard } from './authButtons';
import { PROVIDER_NAME, type AuthProvider } from '../domain/account';
import { getPlayer, signOutLocal } from '../domain/playerStore';
import { currentSession, deleteAccount, linkAccount, loginWith, onSessionChange, sessionProvider, signOutAccount, startSession, type LinkResult, type SessionAccount, type StoredSession } from '../net/session';
import { preloadFacebook } from '../net/facebookProof';
import { preloadGoogle } from '../net/googleProof';
import { syncNow } from '../net/profileSync';

/**
 * Diálogo AJUSTES (mismo estilo que RANGOS): sonido, vibración y temblor de pantalla.
 * Cada cambio se guarda y se aplica al momento (con una pequeña muestra: sonido, vibración o temblor).
 * Se cierra con CERRAR o tocando fuera.
 */
const NAVY = 0x0b1733;
const NEON = 0x3a7bff;
const GOLD = 0xffc42e;
const ON = 0x3ccf5a;

const VERSION = '1.0.0';

export function showSettings(scene: Phaser.Scene, o: { depth?: number; onClose?: () => void } = {}) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const depth = o.depth ?? 9000;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const close = () => {
    objs.forEach((g) => g.destroy());
    objs.length = 0;
    o.onClose?.();
  };

  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setScrollFactor(0).setDepth(depth).setInteractive();
  shade.on('pointerdown', close);
  shade.setAlpha(0);
  scene.tweens.add({ targets: shade, alpha: 1, duration: 160 });
  objs.push(shade);

  // ---------------------------------------------------------------- panel
  const pw = Math.min(620, W - 40);
  const headH = 104;
  const footH = 150;
  // PRIVACIDAD DE ANUNCIOS: solo donde aplica el aviso de consentimiento (UE); en Chile no aparece
  const privacy = adsPrivacyAvailable();
  const dev = isDevMode(); // (24-11-2026) con el modo desarrollo: fila PROBAR TUTORIAL LVL
  const tutorialMode = !dev && isTutorialMatch(getPlayer().level, dev, false);
  const showRival = !tutorialMode;
  const showHidePets = getPlayer().level > 20; // (10-12-2026) esta opción aparece recién después del nivel 20
  // (cambio 833, usuario) MODO ONLINE solo en MODO DESARROLLO: el juego normal siempre usa el servidor
  const rows = 5 + (dev ? 1 : 0) + (showRival ? 1 : 0) + (showHidePets ? 1 : 0) + (privacy ? 1 : 0) + (dev ? 1 : 0); // una sola fila de VIBRACIÓN
  const rowH = rows > 9 ? 92 : rows > 7 ? 100 : 108;
  const ph = headH + rowH * rows + footH;
  const panel = scene.add.container(W / 2, H / 2).setScrollFactor(0).setDepth(depth + 1);
  panel.add(scene.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive()); // no cierra al tocar dentro
  const x = -pw / 2;
  const y = -ph / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 4, y + 8, pw, ph, 26);
  g.lineStyle(12, NEON, 0.22).strokeRoundedRect(x, y, pw, ph, 26);
  g.fillStyle(0x0a1638, 1).fillRoundedRect(x - 4, y - 4, pw + 8, ph + 8, 29);
  g.fillStyle(NAVY, 0.97).fillRoundedRect(x, y, pw, ph, 26);
  g.fillStyle(0x1b2d5c, 0.55).fillRoundedRect(x + 4, y + 4, pw - 8, 84, { tl: 22, tr: 22, bl: 0, br: 0 });
  g.lineStyle(3, NEON, 1).strokeRoundedRect(x, y, pw, ph, 26);
  g.lineStyle(1.5, GOLD, 0.45).strokeRoundedRect(x + 8, y + 8, pw - 16, ph - 16, 20);
  panel.add(g);
  panel.add(scene.add.text(0, y + 46, 'AJUSTES', { fontFamily: FONT, fontSize: '44px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(4));

  const rowY = (i: number) => y + headH + rowH * i + rowH / 2;
  const sep = scene.add.graphics();
  for (let i = 1; i < rows; i++) sep.lineStyle(2, 0x2c4a8a, 0.8).lineBetween(x + 28, y + headH + rowH * i, x + pw - 28, y + headH + rowH * i);
  panel.add(sep);

  const label = (i: number, title: string, sub: string, icon: (gr: Phaser.GameObjects.Graphics) => void) => {
    const ic = scene.add.graphics({ x: x + 62, y: rowY(i) });
    ic.fillStyle(0x0a1638, 1).fillCircle(0, 0, 30);
    ic.lineStyle(3, NEON, 1).strokeCircle(0, 0, 30);
    icon(ic);
    panel.add(ic);
    panel.add(scene.add.text(x + 108, rowY(i) - 14, title, { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0, 0.5));
    const subTxt = scene.add.text(x + 109, rowY(i) + 18, sub, { fontFamily: FONT, fontSize: '16px', color: '#7f93bf' }).setOrigin(0, 0.5);
    panel.add(subTxt);
    return subTxt;
  };

  // ---------------------------------------------------------------- filas
  const s = getSettings();
  label(0, 'SONIDO', 'Efectos del juego', speakerIcon);
  panel.add(toggle(scene, x + pw - 92, rowY(0), s.sound, (on) => {
    setSettings({ sound: on });
    if (on) blip(scene);
  }));

  label(1, 'VIBRACIÓN', 'Pantalla y dispositivo', shakeIcon);
  panel.add(segmented(scene, x + pw - 34, rowY(1), s.shake, (lvl) => {
    setSettings({ shake: lvl });
    if (lvl > 0) scene.cameras.main.shake(220, 0.012); // muestra con el nivel elegido
  }));

  if (showRival) {
    label(2, 'RIVAL', 'AUTO = según tu nivel', rivalIcon);
    panel.add(cycler(scene, x + pw - 34, rowY(2), s.rival, (v) => setSettings({ rival: v })));
  }

  // (09-12-2026, usuario) MASCOTA: ocultarla en el PARTIDO (a algunos jugadores competitivos les molesta); en la VS y en el menú se sigue viendo
  // (09-12-2026, usuario) también las del rival; con un DEFENSIVO de mascota, la tuya aparece solo al usarlo
  let next = showRival ? 3 : 2;
  if (showHidePets) {
    label(next, 'OCULTAR MASCOTAS', 'En el partido: tuya y del rival', petIcon);
    panel.add(toggle(scene, x + pw - 92, rowY(next), s.hidePetInMatch, (on) => setSettings({ hidePetInMatch: on })));
    next++;
  }

  // MODO ONLINE: ON = servidor (buscar rival real); OFF = sin multijugador (JUGAR va directo al BOT). Se guarda en el dispositivo.
  // (cambio 833, usuario) solo en MODO DESARROLLO: sin él, el juego siempre usa el servidor (sin servidor no se entra)
  if (dev) {
  const onlineHost = ONLINE_URL.replace(/^https?:\/\//, '');
  const onlineSub = (on: boolean) => (on ? 'Servidor · ' + onlineHost : 'Sin conexión · solo contra BOT');
  // Durante el tutorial el modo online queda activo para que esté preparado, pero la búsqueda real comienza después del nivel 12.
  if (tutorialMode) setOnlineMode(true);
  const onlineInitial = tutorialMode || getOnlineMode();
  const subOnline = label(next, 'MODO ONLINE', onlineSub(onlineInitial), globeIcon);
  panel.add(
    toggle(
      scene,
      x + pw - 92,
      rowY(next),
      onlineInitial,
      (on) => {
        setOnlineMode(on);
        disconnect(); // cierra la conexión anterior: la próxima búsqueda usa el servidor del nuevo modo
        subOnline.setText(onlineSub(on));
        if (on) void startSession(); // (10-12-2026) al volver a ONLINE, entra (o comprueba) la cuenta de invitado
      },
      'ON',
      'OFF',
      tutorialMode ? (nextOn, apply) => { if (nextOn) apply(); } : undefined,
    ),
  );
  next++;
  }

  // MODO DESARROLLO: ON = perfil de pruebas aparte (nivel máximo, todo desbloqueado, 5.000 monedas); OFF = perfil normal, que al
  // pasar a OFF se borra y empieza de cero (nivel 1, nada desbloqueado).
  // La app arranca en ON. Al cambiarlo se guarda y la app se REINICIA, para que arranque entera con el perfil que corresponde.
  const devSub = (on: boolean) => (on ? `Nivel ${DEV_LEVEL} · todo desbloqueado · ${DEV_COINS.toLocaleString('es-CL')} monedas` : 'Empieza de cero: nivel 1, nada desbloqueado');
  const subDev = label(next, 'MODO DESARROLLO', devSub(isDevMode()), devIcon);
  panel.add(
    toggle(
      scene,
      x + pw - 92,
      rowY(next),
      isDevMode(),
      (on) => {
        writeDevMode(on);
        subDev.setText(`Reiniciando… ${devSub(on)}`);
        scene.time.delayedCall(300, () => window.location.reload());
      },
      'ON',
      'OFF',
      // (27-11-2026, usuario) ENCENDERLO pide la contraseña; apagarlo no
      (next, apply) => {
        if (!next) return apply();
        askPassword(scene, { title: 'MODO DESARROLLO', max: DEV_PASSWORD_MAX, check: checkDevPassword, onOk: apply, depth: depth + 50 });
      },
    ),
  );
  next++;

  // (24-11-2026, usuario) PROBAR TUTORIAL LVL (solo con el modo desarrollo): perfil NORMAL nuevo en el nivel elegido, con el tutorial de los
  // niveles anteriores ya visto; pasa a modo OFF (sin el borrado de siempre) y reinicia la app (domain/devMode.ts startTutorialAt)
  if (dev) {
    const subTut = label(next, 'TUTORIAL LVL', 'Perfil normal desde ese nivel', tutorialIcon);
    let lvl = 1;
    panel.add(numberPicker(scene, x + pw - 34 - 140 - 12, rowY(next), 1, 1, MAX_LEVEL, (v) => (lvl = v)));
    panel.add(pillButton(scene, x + pw - 34, rowY(next), 'PROBAR', () => {
      startTutorialAt(lvl);
      subTut.setText(`Reiniciando… nivel ${lvl}, modo OFF`);
      scene.time.delayedCall(300, () => window.location.reload());
    }, 140));
    next++;
  }

  if (privacy) {
    label(next, 'PRIVACIDAD', 'Consentimiento de anuncios', shieldIcon);
    panel.add(pillButton(scene, x + pw - 34, rowY(next), 'ELEGIR', () => void openAdsPrivacy()));
  }

  // (10-12-2026) Texto más claro para cualquier jugador: incluye sugerencias y problemas.
  label(rows - 2, 'AYÚDANOS A MEJORAR', 'Comparte tus sugerencias, ideas o problemas', bugIcon);
  panel.add(pillButton(scene, x + pw - 34, rowY(rows - 2), 'ESCRIBIR', () => openBugReport(scene)));
  const signInY = rowY(rows - 1);
  const signInLeft = x + 30;
  const signInWidth = pw - 70;
  const signInHeight = 64;
  const signInTop = signInY - signInHeight / 2;
  const signInBorder = scene.add.graphics();
  signInBorder.fillStyle(0x0a1638, 1).fillRoundedRect(signInLeft, signInTop, signInWidth, signInHeight, signInHeight / 2);
  signInBorder.lineStyle(2, NEON, 0.82).strokeRoundedRect(signInLeft, signInTop, signInWidth, signInHeight, signInHeight / 2);
  signInBorder.fillStyle(0x1b2d5c, 1).fillCircle(x + 62, signInY, 23);
  signInBorder.fillStyle(0xc5d8ff, 1).fillCircle(x + 62, signInY - 7, 5);
  signInBorder.fillRoundedRect(x + 52, signInY + 1, 20, 10, 5);
  // (27-11-2026, usuario) INVITADO: "VINCULAR CUENTA" (abre los proveedores); con cuenta: "CERRAR SESIÓN" (pide confirmación)
  const account = getPlayer().account;
  // (cambio 825) con Google / Facebook: "MI CUENTA" (abre la card de la cuenta y CERRAR SESIÓN)
  const signInLabel = scene.add.text(x + 108, signInY, account ? 'CERRAR SESIÓN' : sessionProvider() ? 'MI CUENTA' : 'VINCULAR CUENTA', { fontFamily: FONT, fontSize: '26px', color: '#ffffff' }).setOrigin(0, 0.5);
  // (10-12-2026, usuario) invitado con sesión en el servidor (net/session.ts): 'CUENTA: INVITADO #<número>'; sin servidor aún, 'INVITADO'
  // (10-12-2026) con Facebook vinculado: 'CUENTA #<número> · FACEBOOK'; sesión de Facebook vencida: 'VUELVE A ENTRAR'
  const guestText = (s: Readonly<StoredSession>) => {
    if (dev) return 'MODO DESARROLLO'; // (10-12-2026, usuario) el perfil de pruebas no se registra en la BD (cambio 804: antes 'DESARROLLO: SIN CUENTA')
    if (!s.account) return 'INVITADO';
    if (s.relogin) return `CUENTA #${s.account.numero} · VUELVE A ENTRAR`;
    const linked = (s.keys ?? []).filter((k): k is AuthProvider => k in PROVIDER_NAME).map((k) => PROVIDER_NAME[k].toUpperCase());
    return linked.length ? `CUENTA #${s.account.numero} · ${linked.join(' · ')}` : `CUENTA: INVITADO #${s.account.numero}`;
  };
  const signInStatus = scene.add.text(x + pw - 60, signInY, account ? (account.email ?? PROVIDER_NAME[account.provider]).toUpperCase() : guestText(currentSession()), { fontFamily: FONT, fontSize: '16px', color: account ? '#7dffb0' : '#ffd23f' }).setOrigin(1, 0.5);
  const fitStatus = () => signInStatus.setScale(signInStatus.width > pw * 0.32 ? (pw * 0.32) / signInStatus.width : 1);
  fitStatus();
  if (!account) {
    // si la sesión termina de entrar con AJUSTES abierto, se actualiza
    const off = onSessionChange((s) => {
      if (signInLabel.active) signInLabel.setText(sessionProvider(s) ? 'MI CUENTA' : 'VINCULAR CUENTA');
      if (signInStatus.active) signInStatus.setText(guestText(s));
      if (signInStatus.active) fitStatus();
    });
    signInStatus.once(Phaser.GameObjects.Events.DESTROY, off);
  }
  panel.add([signInBorder, signInLabel, signInStatus]);
  // (10-12-2026, usuario, cambio 804) en MODO DESARROLLO no se vincula cuenta: la fila se ve apagada y no responde
  if (dev && !account) {
    signInBorder.setAlpha(0.45);
    signInLabel.setAlpha(0.45);
  }
  const signInHit = scene.add.zone(signInLeft + signInWidth / 2, signInY, signInWidth, signInHeight).setInteractive({ useHandCursor: !(dev && !account) });
  signInHit.on('pointerup', () => {
    if (!account && dev) return; // modo desarrollo: bloqueado
    if (!account) return openLinkDialog(scene, depth + 50);
    showConfirm(scene, {
      title: 'CERRAR SESIÓN',
      message: `¿Salir de tu cuenta de ${PROVIDER_NAME[account.provider]}?`,
      detail: 'Tu progreso queda guardado en tu cuenta. Para volver, inicia sesión otra vez.',
      confirmLabel: 'SALIR',
      cancelLabel: 'VOLVER',
      depth: depth + 50,
      badge: 'ball',
      onConfirm: () => {
        signOutLocal();
        scene.time.delayedCall(200, () => window.location.reload());
      },
      onCancel: () => undefined,
    });
  });
  panel.add(signInHit);

  // ---------------------------------------------------------------- pie
  const btnY = y + ph - 92;
  const btn = arcadeButton(scene, 0, btnY, Math.min(320, pw - 120), 84, 'CERRAR', close, { palette: 'blue', shape: 'rounded' }); // (cambio 826) sin bordes diagonales
  panel.add(btn);
  panel.add(scene.add.text(0, y + ph - 30, `RACKETS FURY V${VERSION}`, { fontFamily: FONT, fontSize: '15px', color: '#5d6f99' }).setOrigin(0.5).setLetterSpacing(1));

  panel.setScale(0.85).setAlpha(0);
  scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  objs.push(panel);
  return close;
}
// ---------------------------------------------------------------- controles
/** Interruptor ON/OFF (pastilla con bolita que se desliza). */
function toggle(scene: Phaser.Scene, x: number, y: number, initial: boolean, onChange: (on: boolean) => void, onLabel = 'SÍ', offLabel = 'NO', guard?: (next: boolean, apply: () => void) => void) {
  const w = 104;
  const h = 50;
  const c = scene.add.container(x, y);
  const track = scene.add.graphics();
  const knob = scene.add.container(0, 0);
  const kg = scene.add.graphics();
  kg.fillStyle(0x000000, 0.3).fillCircle(1, 3, h / 2 - 5);
  kg.fillStyle(0xffffff, 1).fillCircle(0, 0, h / 2 - 6);
  knob.add(kg);
  const txt = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#ffffff' }).setOrigin(0.5);
  c.add([track, txt, knob]);
  let on = initial;
  const draw = (anim: boolean) => {
    track.clear();
    track.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, (h + 6) / 2);
    track.fillStyle(on ? ON : 0x3a4560, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    track.fillStyle(0xffffff, on ? 0.18 : 0.06).fillRoundedRect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.4, h * 0.2);
    txt.setText(on ? onLabel : offLabel).setX(on ? -w / 4 + 2 : w / 4 - 2).setColor(on ? '#ffffff' : '#9aa6c4');
    const kx = on ? w / 2 - h / 2 : -w / 2 + h / 2;
    scene.tweens.killTweensOf(knob);
    if (anim) scene.tweens.add({ targets: knob, x: kx, duration: 140, ease: 'Quad.easeOut' });
    else knob.x = kx;
  };
  draw(false);
  c.setSize(w + 20, h + 20).setInteractive({ useHandCursor: true });
  c.on('pointerup', () => {
    const next = !on;
    const apply = () => {
      on = next;
      draw(true);
      onChange(on);
    };
    // `guard`: decide antes de cambiar (p. ej. pedir una contraseña); si no llama a apply, el interruptor no se mueve
    if (guard) guard(next, apply);
    else apply();
  });
  return c;
}

/** Selector de 3 opciones del temblor: NORMAL / SUAVE / NO (`right` = borde derecho). */
function segmented(scene: Phaser.Scene, right: number, y: number, initial: ShakeLevel, onChange: (lvl: ShakeLevel) => void) {
  const opts: [ShakeLevel, string][] = [
    [1, 'NORMAL'],
    [0.5, 'SUAVE'],
    [0, 'NO'],
  ];
  const segW = 82;
  const h = 50;
  const w = segW * opts.length;
  const c = scene.add.container(right - w / 2, y);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  bg.fillStyle(0x223156, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  c.add(bg);
  const sel = scene.add.graphics();
  c.add(sel);
  const labels = opts.map(([, t], i) => {
    const tx = scene.add.text(-w / 2 + segW * i + segW / 2, 0, t, { fontFamily: FONT, fontSize: '16px', color: '#9aa6c4' }).setOrigin(0.5);
    c.add(tx);
    return tx;
  });
  let cur = Math.max(0, opts.findIndex(([v]) => v === initial));
  const draw = () => {
    sel.clear();
    sel.fillStyle(NEON, 1).fillRoundedRect(-w / 2 + segW * cur + 3, -h / 2 + 3, segW - 6, h - 6, 12);
    sel.fillStyle(0xffffff, 0.16).fillRoundedRect(-w / 2 + segW * cur + 6, -h / 2 + 5, segW - 12, h * 0.36, 8);
    labels.forEach((t, i) => t.setColor(i === cur ? '#ffffff' : '#9aa6c4'));
  };
  draw();
  opts.forEach(([v], i) => {
    const hit = scene.add.rectangle(-w / 2 + segW * i + segW / 2, 0, segW, h + 16, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      if (cur === i) return;
      cur = i;
      draw();
      onChange(v);
    });
    c.add(hit);
  });
  return c;
}

/** Selector con flechas ‹ VALOR › de la dificultad del rival (`right` = borde derecho). */
function cycler(scene: Phaser.Scene, right: number, y: number, initial: RivalSetting, onChange: (v: RivalSetting) => void) {
  const w = 246;
  const h = 50;
  const c = scene.add.container(right - w / 2, y);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  bg.fillStyle(0x223156, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  bg.fillStyle(NEON, 1).fillRoundedRect(-w / 2 + 50, -h / 2 + 3, w - 100, h - 6, 12);
  bg.fillStyle(0xffffff, 0.16).fillRoundedRect(-w / 2 + 53, -h / 2 + 5, w - 106, h * 0.36, 8);
  c.add(bg);
  const COLORS: Record<RivalSetting, string> = { auto: '#ffffff', facil: '#9dffb0', normal: '#ffffff', dificil: '#ffd23f', experto: '#ff8a8a' };
  const txt = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '19px', color: '#ffffff' }).setOrigin(0.5);
  c.add(txt);
  let cur = Math.max(0, RIVAL_OPTIONS.findIndex((o) => o.v === initial));
  const draw = () => {
    const o = RIVAL_OPTIONS[cur];
    txt.setText(o.label).setColor(COLORS[o.v]);
  };
  draw();
  const arrow = (dir: -1 | 1) => {
    const ax = dir * (w / 2 - 25);
    const t = scene.add.text(ax, -2, dir < 0 ? '‹' : '›', { fontFamily: FONT, fontSize: '34px', color: '#cfe0ff' }).setOrigin(0.5);
    const hit = scene.add.rectangle(ax, 0, 54, h + 16, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      cur = (cur + dir + RIVAL_OPTIONS.length) % RIVAL_OPTIONS.length;
      draw();
      scene.tweens.add({ targets: txt, scale: { from: 1.18, to: 1 }, duration: 160, ease: 'Back.easeOut' });
      onChange(RIVAL_OPTIONS[cur].v);
    });
    c.add([t, hit]);
  };
  arrow(-1);
  arrow(1);
  return c;
}

/** Botón pastilla (mismo estilo que el selector del rival; `right` = borde derecho). */
function pillButton(scene: Phaser.Scene, right: number, y: number, text: string, onTap: () => void, w = 160) {
  const h = 50;
  const c = scene.add.container(right - w / 2, y);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  bg.fillStyle(NEON, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  bg.fillStyle(0xffffff, 0.16).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.38, 10);
  c.add(bg);
  c.add(scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: '19px', color: '#ffffff' }).setOrigin(0.5));
  c.setSize(w + 16, h + 16).setInteractive({ useHandCursor: true });
  c.on('pointerup', () => {
    scene.tweens.add({ targets: c, scale: { from: 0.92, to: 1 }, duration: 140, ease: 'Back.easeOut' });
    onTap();
  });
  return c;
}

/** (24-11-2026) Selector numérico ‹ N › (`right` = borde derecho), de `min` a `max` (da la vuelta). */
function numberPicker(scene: Phaser.Scene, right: number, y: number, initial: number, min: number, max: number, onChange: (v: number) => void) {
  const w = 140;
  const h = 50;
  const c = scene.add.container(right - w / 2, y);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  bg.fillStyle(0x223156, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  c.add(bg);
  const txt = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '24px', color: '#ffd23f' }).setOrigin(0.5);
  c.add(txt);
  let v = initial;
  const draw = () => txt.setText(String(v));
  draw();
  const arrow = (dir: -1 | 1) => {
    const ax = dir * (w / 2 - 22);
    const t = scene.add.text(ax, -2, dir < 0 ? '‹' : '›', { fontFamily: FONT, fontSize: '34px', color: '#cfe0ff' }).setOrigin(0.5);
    const hit = scene.add.rectangle(ax, 0, 50, h + 16, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      v = v + dir > max ? min : v + dir < min ? max : v + dir;
      draw();
      scene.tweens.add({ targets: txt, scale: { from: 1.18, to: 1 }, duration: 160, ease: 'Back.easeOut' });
      onChange(v);
    });
    c.add([t, hit]);
  };
  arrow(-1);
  arrow(1);
  return c;
}

// ---------------------------------------------------------------- iconos (dibujados)
function tutorialIcon(g: Phaser.GameObjects.Graphics) {
  // birrete con borla (lección)
  g.fillStyle(0xffffff, 1);
  g.beginPath().moveTo(0, -12).lineTo(16, -4).lineTo(0, 4).lineTo(-16, -4).closePath().fillPath();
  g.fillRect(-9, 0, 18, 9);
  g.lineStyle(2.5, 0xffd23f, 1).lineBetween(12, -2, 12, 9);
  g.fillStyle(0xffd23f, 1).fillCircle(12, 11, 3);
}
function bugIcon(g: Phaser.GameObjects.Graphics) {
  // bichito: cuerpo, cabeza, patas y antenas
  g.fillStyle(0xffffff, 1).fillEllipse(0, 3, 16, 20).fillCircle(0, -9, 5);
  g.lineStyle(2.5, 0xffffff, 1);
  for (const yy of [-2, 4, 10]) g.lineBetween(-8, yy, -14, yy - 3).lineBetween(8, yy, 14, yy - 3);
  g.lineBetween(-2, -13, -6, -18).lineBetween(2, -13, 6, -18);
  g.lineStyle(2, 0x0a1638, 1).lineBetween(0, -5, 0, 12);
}

function shieldIcon(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0xffffff, 1);
  g.beginPath().moveTo(0, -15).lineTo(13, -9).lineTo(11, 5).lineTo(0, 15).lineTo(-11, 5).lineTo(-13, -9).closePath().fillPath();
  g.lineStyle(3.5, 0x3ccf5a, 1);
  g.beginPath().moveTo(-6, 0).lineTo(-1, 5).lineTo(7, -5).strokePath();
}

function devIcon(g: Phaser.GameObjects.Graphics) {
  // llave de herramientas: "</>" estilizado
  g.lineStyle(3.5, 0xffffff, 1);
  g.beginPath().moveTo(-6, -9).lineTo(-15, 0).lineTo(-6, 9).strokePath();
  g.beginPath().moveTo(6, -9).lineTo(15, 0).lineTo(6, 9).strokePath();
  g.lineStyle(3.5, 0xffd23f, 1).lineBetween(3, -12, -3, 12);
}

function petIcon(g: Phaser.GameObjects.Graphics) {
  // huella: almohadilla y 4 dedos
  g.fillStyle(0xffffff, 1).fillEllipse(0, 6, 18, 14);
  g.fillCircle(-10, -4, 4).fillCircle(-4, -11, 4).fillCircle(4, -11, 4).fillCircle(10, -4, 4);
}

function globeIcon(g: Phaser.GameObjects.Graphics) {
  g.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, 14);
  g.lineBetween(-14, 0, 14, 0);
  g.strokeEllipse(0, 0, 14, 28);
}

function rivalIcon(g: Phaser.GameObjects.Graphics) {
  // cara de robot (rival)
  g.fillStyle(0xffffff, 1).fillRoundedRect(-13, -10, 26, 22, 6);
  g.fillStyle(0x0a1638, 1).fillCircle(-5, 0, 3.5).fillCircle(5, 0, 3.5);
  g.fillStyle(0xff5a6a, 1).fillRect(-6, 7, 12, 2.5);
  g.lineStyle(3, 0xffffff, 1).lineBetween(0, -10, 0, -16);
  g.fillStyle(0xffd23f, 1).fillCircle(0, -17, 3);
}

function speakerIcon(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0xffffff, 1).fillRect(-14, -6, 8, 12);
  g.fillTriangle(-6, -6, 4, -14, 4, 14).fillTriangle(-6, -6, -6, 6, 4, 14);
  g.lineStyle(3, 0xffffff, 1);
  g.beginPath().arc(4, 0, 9, -0.7, 0.7).strokePath();
  g.beginPath().arc(4, 0, 15, -0.75, 0.75).strokePath();
}

function shakeIcon(g: Phaser.GameObjects.Graphics) {
  g.lineStyle(3, 0xffffff, 1).strokeRoundedRect(-11, -11, 22, 22, 4);
  g.lineStyle(3, 0xffd23f, 1);
  g.lineBetween(-18, -6, -14, -2).lineBetween(-14, -2, -18, 2).lineBetween(-18, 2, -14, 6);
  g.lineBetween(18, -6, 14, -2).lineBetween(14, -2, 18, 2).lineBetween(18, 2, 14, 6);
}

/** Pitido corto de confirmación al activar el sonido. */
function blip(scene: Phaser.Scene) {
  const ctx = (scene.sound as unknown as { context?: AudioContext }).context;
  if (!ctx) return;
  setTimeout(() => {
    if (ctx.state !== 'running') return;
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gn.gain.setValueAtTime(0.0001, ctx.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
    o.connect(gn).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.2);
  }, 60);
}

/**
 * (27-11-2026, usuario) VINCULAR CUENTA (jugador INVITADO): los botones de los proveedores (los mismos de INICIAR SESIÓN). (10-12-2026) Cada
 * uno llama a POST /api/auth/link (net/session.ts): mientras no haya SDK ni verificador de la plataforma dice "próximamente".
 */
/**
 * (10-12-2026, usuario) DOS CUENTAS QUE CHOCAN (versión simple): ese Facebook ya es de OTRA cuenta. No se mezclan y se conservan las dos:
 * QUEDARME sigue con esta; USAR ESA entra a la otra (net/session.ts loginWith), baja su progreso y reinicia el juego.
 */
function chooseAccount(scene: Phaser.Scene, depth: number, p: AuthProvider, actual: SessionAccount | null, otra: SessionAccount | null, closeLink: () => void) {
  const desc = (a: SessionAccount | null) => (a ? `#${a.numero} · nivel ${a.nivel} · ${a.monedas.toLocaleString('es-CL')} monedas` : '—');
  showConfirm(scene, {
    title: 'YA TIENE OTRA CUENTA',
    message: `Ese ${PROVIDER_NAME[p]} es de la cuenta ${desc(otra)}.`,
    detail: `Esta: ${desc(actual)}. No se mezclan: las dos quedan guardadas.`,
    confirmLabel: 'USAR ESA',
    cancelLabel: 'QUEDARME',
    depth,
    badge: 'ball',
    onConfirm: () => {
      void loginWith(p).then(async (r) => {
        if (r.kind !== 'ok') return;
        closeLink();
        await syncNow();
        window.location.reload(); // el juego arranca entero con la otra cuenta
      });
    },
    onCancel: () => undefined,
  });
}

/**
 * (10-12-2026, usuario, cambio 825) MI CUENTA (ya entró con Google / Facebook): con eso basta. Card de la plataforma (la de ¿CÓMO TE
 * LLAMAS?) y debajo, del mismo ancho, CERRAR SESIÓN: sube el progreso, olvida la sesión de este teléfono y reinicia en INICIAR SESIÓN,
 * donde puede entrar con otra plataforma (si ese Facebook / Google no tiene cuenta, nace una NUEVA).
 */
function openAccountDialog(scene: Phaser.Scene, depth: number, p: AuthProvider) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const close = () => objs.forEach((o) => o.destroy());
  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.8).setOrigin(0).setScrollFactor(0).setDepth(depth).setInteractive();
  shade.on('pointerup', close);
  objs.push(shade);
  const pw = Math.min(600, W - 40);
  const bw = pw - 70;
  const ph = 740; // (cambio 838) + BORRAR MI CUENTA
  const panel = scene.add.container(W / 2, H / 2).setScrollFactor(0).setDepth(depth + 1);
  objs.push(panel);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.4).fillRoundedRect(-pw / 2 + 4, -ph / 2 + 8, pw, ph, 26);
  g.fillStyle(NAVY, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
  g.lineStyle(4, NEON, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
  panel.add(g);
  panel.add(scene.add.zone(0, 0, pw, ph).setInteractive());
  panel.add(scene.add.text(0, -ph / 2 + 50, 'MI CUENTA', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(1));
  // (cambio 826, usuario) ficha de la cuenta: nombre, número y nivel, y qué significa tener la cuenta con esa plataforma
  const acc = currentSession().account;
  const me = getPlayer();
  const iy = -ph / 2 + 92;
  const ih = 200;
  const info = scene.add.graphics();
  info.fillStyle(0x060f2a, 0.92).fillRoundedRect(-bw / 2, iy, bw, ih, 20);
  info.lineStyle(2, NEON, 0.5).strokeRoundedRect(-bw / 2, iy, bw, ih, 20);
  panel.add(info);
  const left = -bw / 2 + 26;
  panel.add(scene.add.text(left, iy + 34, (acc?.nombre || me.name || 'JUGADOR').toUpperCase(), { fontFamily: FONT, fontSize: '30px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5));
  const tags = [acc ? `CUENTA #${acc.numero}` : null, `NIVEL ${me.level}`].filter(Boolean).join('  ·  ');
  panel.add(scene.add.text(bw / 2 - 26, iy + 34, tags, { fontFamily: FONT, fontSize: '18px', color: '#ffd23f' }).setOrigin(1, 0.5));
  info.fillStyle(NEON, 0.35).fillRect(left, iy + 62, bw - 52, 2);
  panel.add(scene.add.text(left, iy + 72, `Tu progreso se guarda en tu cuenta de ${PROVIDER_NAME[p]}: personajes, ítems, monedas, pase, liga y amigos.\nEntra con ${PROVIDER_NAME[p]} en cualquier teléfono y sigue donde quedaste.`, { fontFamily: FONT, fontSize: '18px', color: '#c5d8ff', lineSpacing: 6, wordWrap: { width: bw - 52 } }).setOrigin(0, 0));
  const cardY = iy + ih + 26 + 48;
  panel.add(providerCard(scene, 0, cardY, bw, p).card);
  // CERRAR SESIÓN: card del mismo ancho y alto
  const oy = cardY + 116;
  const oh = 96;
  const out = scene.add.container(0, oy);
  const og = scene.add.graphics();
  og.fillStyle(0x000000, 0.35).fillRoundedRect(-bw / 2 + 3, -oh / 2 + 6, bw, oh, 22);
  og.fillStyle(0x060f2a, 0.92).fillRoundedRect(-bw / 2, -oh / 2, bw, oh, 22);
  og.lineStyle(3, 0xff5a5a, 1).strokeRoundedRect(-bw / 2, -oh / 2, bw, oh, 22);
  // icono: puerta con flecha hacia afuera
  const ix = -bw / 2 + 48;
  og.lineStyle(4, 0xff7a7a, 1).strokeRoundedRect(ix - 18, -20, 22, 40, 4);
  og.beginPath().moveTo(ix - 2, 0).lineTo(ix + 22, 0).strokePath();
  og.beginPath().moveTo(ix + 14, -8).lineTo(ix + 22, 0).lineTo(ix + 14, 8).strokePath();
  out.add(og);
  out.add(scene.add.text(-bw / 2 + 120, -16, 'CERRAR SESIÓN', { fontFamily: FONT, fontSize: '30px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5));
  out.add(scene.add.text(-bw / 2 + 120, 20, 'Para entrar con otra cuenta', { fontFamily: FONT, fontSize: '17px', color: '#8ea8da' }).setOrigin(0, 0.5));
  const hit = scene.add.zone(0, 0, bw, oh).setInteractive({ useHandCursor: true });
  out.add(hit);
  panel.add(out);
  let busy = false;
  hit.on('pointerdown', () => scene.tweens.add({ targets: out, scale: 0.97, duration: 70, yoyo: true }));
  hit.on('pointerup', () => {
    if (busy) return;
    showConfirm(scene, {
      title: 'CERRAR SESIÓN',
      message: `¿Salir de tu cuenta de ${PROVIDER_NAME[p]}?`,
      detail: 'Tu progreso queda guardado.\nPara volver, entra con la misma cuenta.', // (cambio 827) en 2 filas
      flat: true, // (cambio 828) SALIR y VOLVER planos (sin forma inclinada ni sombra)
      extraH: 50,
      centered: true, // (cambio 829) más abajo, al centro
      confirmLabel: 'SALIR',
      cancelLabel: 'VOLVER',
      depth: depth + 10,
      badge: 'ball',
      onConfirm: () => {
        busy = true;
        void (async () => {
          await syncNow(); // lo último jugado queda en la cuenta antes de salir
          await signOutAccount();
          signOutLocal();
          window.location.reload(); // abre INICIAR SESIÓN
        })();
      },
      onCancel: () => undefined,
    });
  });
  deleteAccountLink(scene, panel, ph / 2 - 128, depth, pw);
  panel.add(arcadeButton(scene, 0, ph / 2 - 58, Math.min(300, pw - 120), 76, 'CERRAR', close, { palette: 'blue', noShadow: true, shape: 'rounded' }));
  panel.setScale(0.85).setAlpha(0);
  scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
}

/**
 * (10-12-2026, usuario, cambio 838) BORRAR MI CUENTA (lo exige Google Play): enlace rojo y discreto; pide confirmar y, con el servidor,
 * borra la cuenta y TODO su progreso (net/session.ts deleteAccount). Luego el teléfono queda como recién instalado (INICIAR SESIÓN).
 */
function deleteAccountLink(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, y: number, depth: number, pw: number) {
  const t = scene.add.text(0, y, 'BORRAR MI CUENTA', { fontFamily: FONT, fontSize: '18px', color: '#ff7a7a' }).setOrigin(0.5).setLetterSpacing(1);
  const line = scene.add.rectangle(0, y + 13, t.width, 2, 0xff7a7a, 0.8);
  const hit = scene.add.zone(0, y, Math.max(t.width + 40, 220), 44).setInteractive({ useHandCursor: true });
  panel.add([t, line, hit]);
  let busy = false;
  const note = (msg: string) => {
    const n = scene.add.text(0, y - 34, msg, { fontFamily: FONT, fontSize: '18px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5, align: 'center', wordWrap: { width: pw - 60 } }).setOrigin(0.5);
    panel.add(n);
    scene.tweens.add({ targets: n, alpha: 0, delay: 2200, duration: 400, onComplete: () => n.destroy() });
  };
  hit.on('pointerup', () => {
    if (busy) return;
    showConfirm(scene, {
      title: 'BORRAR CUENTA',
      message: '¿Borrar tu cuenta para siempre?',
      detail: 'Se borra todo: monedas, dinero, ítems,\npase, liga y amigos. No se puede deshacer.',
      flat: true,
      extraH: 50,
      centered: true,
      confirmLabel: 'BORRAR',
      cancelLabel: 'VOLVER',
      depth: depth + 10,
      badge: 'ball',
      onConfirm: () => {
        busy = true;
        void (async () => {
          const r = await deleteAccount();
          if (r !== 'ok') {
            busy = false;
            return note(r === 'sesion' ? 'Tu sesión venció. Vuelve a entrar e inténtalo otra vez' : 'Sin conexión. Inténtalo otra vez');
          }
          signOutLocal();
          window.location.reload(); // como recién instalado: INICIAR SESIÓN
        })();
      },
      onCancel: () => undefined,
    });
  });
}

function openLinkDialog(scene: Phaser.Scene, depth: number) {
  // (cambio 825) ya entró con Google / Facebook: MI CUENTA (con eso basta), no más botones para vincular
  const prov = sessionProvider();
  if (prov) return openAccountDialog(scene, depth, prov);
  void preloadFacebook(); // (10-12-2026) web: el SDK de Facebook listo antes de tocar el botón
  void preloadGoogle(); // (cambio 815) web: Google Identity Services listo antes de tocar el botón
  const W = scene.scale.width;
  const H = scene.scale.height;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const close = () => objs.forEach((o) => o.destroy());
  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.8).setOrigin(0).setScrollFactor(0).setDepth(depth).setInteractive();
  shade.on('pointerup', close);
  objs.push(shade);
  const pw = Math.min(600, W - 40);
  const bw = pw - 70;
  const bh = 78;
  const gap = 18;
  const ph = 150 + bh * 3 + gap * 2 + 140 + (currentSession().account ? 50 : 0); // (cambio 838) + BORRAR MI CUENTA
  const panel = scene.add.container(W / 2, H / 2).setScrollFactor(0).setDepth(depth + 1);
  objs.push(panel);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.4).fillRoundedRect(-pw / 2 + 4, -ph / 2 + 8, pw, ph, 26);
  g.fillStyle(NAVY, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
  g.lineStyle(4, NEON, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
  panel.add(g);
  panel.add(scene.add.zone(0, 0, pw, ph).setInteractive()); // el toque dentro del panel no lo cierra
  panel.add(scene.add.text(0, -ph / 2 + 50, 'VINCULAR CUENTA', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(1));
  const sub = scene.add.text(0, -ph / 2 + 96, 'Guarda tu progreso y juega en cualquier teléfono', { fontFamily: FONT, fontSize: '18px', color: '#9fb4e0', align: 'center', wordWrap: { width: pw - 60 } }).setOrigin(0.5);
  panel.add(sub);
  // (10-12-2026, usuario, cambio 806) el aviso dura más (3 s) y se ajusta al ancho: antes duraba 1,3 s y no se alcanzaba a ver al volver de Facebook
  let lastToast: Phaser.GameObjects.Text | undefined;
  const toast = (msg: string) => {
    lastToast?.destroy();
    const t = scene.add.text(0, ph / 2 - 128 - (currentSession().account ? 50 : 0), msg, { fontFamily: FONT, fontSize: '20px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5, align: 'center', wordWrap: { width: pw - 60 } }).setOrigin(0.5);
    lastToast = t;
    panel.add(t);
    scene.tweens.add({ targets: t, alpha: 0, delay: 3000, duration: 400, onComplete: () => t.destroy() });
  };
  // (10-12-2026) por el servidor (net/session.ts linkAccount). Las plataformas aún no tienen verificador (501): 'próximamente'
  let busy = false;
  const linkText = (p: AuthProvider, r: LinkResult) =>
    r.kind === 'ok' ? '¡Cuenta vinculada!'
      : r.kind === 'proximamente' ? `${PROVIDER_NAME[p]}: próximamente`
        : r.kind === 'cancelado' ? `${PROVIDER_NAME[p]} cancelado o sin respuesta. Toca otra vez`
          : r.kind === 'sin_conexion' ? 'Sin conexión con el servidor'
            : r.kind === 'ya_vinculada' ? 'Ya está vinculada'
              : r.kind === 'otra_cuenta' ? 'Esa cuenta ya tiene otro progreso'
                : `No se pudo vincular (${r.code}). Inténtalo más tarde`;
  authButtons(scene, panel, 0, -ph / 2 + 180, bw, (p) => {
    if (busy) return;
    busy = true;
    toast('Conectando…');
    void linkAccount(p).then((r) => {
      busy = false;
      if (r.kind !== 'ok') console.warn('[vincular cuenta]', p, r); // (cambio 806) para ver en la consola por qué no se vinculó
      if (!panel.active) return;
      if (r.kind === 'otra_cuenta') return chooseAccount(scene, depth + 10, p, r.actual, r.otra, close);
      // (10-12-2026, usuario, cambio 806) VINCULADA (o ya lo estaba): se cierra VINCULAR CUENTA y se confirma en grande con el número de
      // la cuenta; la fila de AJUSTES ya dice 'CUENTA #n · FACEBOOK' (onSessionChange)
      if (r.kind === 'ok' || r.kind === 'ya_vinculada') {
        close();
        const n = currentSession().account?.numero;
        return linkedBanner(scene, depth + 10, `${PROVIDER_NAME[p].toUpperCase()} VINCULADO`, n ? `Tu cuenta #${n} queda guardada` : 'Tu progreso queda guardado');
      }
      toast(linkText(p, r));
    });
  }, bh, gap);
  if (currentSession().account) deleteAccountLink(scene, panel, ph / 2 - 132, depth, pw); // (cambio 838) también la cuenta de invitado
  panel.add(arcadeButton(scene, 0, ph / 2 - 62, Math.min(300, pw - 120), 76, 'CERRAR', close, { palette: 'blue', noShadow: true }));
  panel.setScale(0.85).setAlpha(0);
  scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
}

/** (10-12-2026, usuario, cambio 806) aviso grande al vincular una cuenta: se ve 2,4 s (o hasta tocarlo) sobre AJUSTES */
function linkedBanner(scene: Phaser.Scene, depth: number, title: string, sub: string) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.6).setOrigin(0).setScrollFactor(0).setDepth(depth).setInteractive();
  const box = scene.add.container(W / 2, H / 2).setScrollFactor(0).setDepth(depth + 1);
  const bw = Math.min(560, W - 60);
  const g = scene.add.graphics();
  g.fillStyle(NAVY, 1).fillRoundedRect(-bw / 2, -95, bw, 190, 26);
  g.lineStyle(4, 0x3ddc84, 1).strokeRoundedRect(-bw / 2, -95, bw, 190, 26);
  box.add(g);
  box.add(scene.add.text(0, -28, title, { fontFamily: FONT, fontSize: '34px', color: '#7dffb0', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5));
  box.add(scene.add.text(0, 32, sub, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', align: 'center', wordWrap: { width: bw - 50 } }).setOrigin(0.5));
  box.setScale(0.85).setAlpha(0);
  scene.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    scene.tweens.add({ targets: [box, shade], alpha: 0, duration: 250, onComplete: () => { box.destroy(); shade.destroy(); } });
  };
  shade.on('pointerup', hide);
  scene.time.delayedCall(2400, hide);
}
