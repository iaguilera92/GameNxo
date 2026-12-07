import Phaser from 'phaser';
import { FONT } from './theme';
import { modeBand, modeShape } from './modeButtons';
import { CHEST_TEX, GOLD, NAVY, chestImage, coinIcon, drawChestIcon } from './wheelArt';
import { CHEST, chestStatus, formatChestClock, formatChestTime, openChest, type ChestReward } from '../domain/chest';
import { commit, getPlayer } from '../domain/playerStore';
import { drawFadingRays } from './fadeRays';
import { gameClock } from '../domain/timeSource';
import { arcadeButton } from './modeButtons';
import { canShowRewardedAds, showRewarded } from '../ads/ads';

/**
 * CARD del COFRE del menú principal (15-11-2026, ajustada a pedido del usuario; 21-11-2026 del tamaño de la card de DIARIO, 102x84): card pequeña con la forma de RULETAS DIARIAS,
 * encima de ella y alineada a su borde derecho. Solo el COFRE dibujado (sin texto dentro); en la etiqueta de arriba, el tiempo
 * que falta para abrirlo (o "¡ABRIR!"). SOLO aparece si el cofre se ganó en la ruleta (sin cofre = null, no se dibuja).
 * Al abrirlo muestra el premio y la card desaparece.
 * (16-11-2026) Con el cofre aún cerrado, tocarlo ofrece ABRIR YA viendo un ANUNCIO (se salta el tiempo).
 */
export function chestButton(scene: Phaser.Scene, x: number, y: number, onToast: (m: string) => void, w = 102, h = 84, awaitingArrival = false) {
  if (chestStatus(getPlayer() as never, gameClock.now()).kind === 'none') return null;
  const c = scene.add.container(x, y).setDepth(50);
  const g = scene.add.graphics();
  const glow = scene.add.circle(0, 3, 30, 0xffffff, 0).setBlendMode(Phaser.BlendModes.ADD);
  const icon = scene.add.graphics({ x: 0, y: 3 });
  // (17-11-2026, usuario) el COFRE en imagen, del nivel actual (normal / oro / épico); sin textura, el dibujado (icon)
  const iconImg = scene.textures.exists(CHEST_TEX[0]) ? scene.add.image(0, 3, CHEST_TEX[0]).setDisplaySize(60, 60) : null;
  // etiqueta de arriba (como "RULETAS DIARIAS"), centrada: el tiempo que falta
  const tag = scene.add.graphics();
  // (07-12-2026, usuario) centrada como la de RIESGO: la forma inclinada de la card la hacía verse a la izquierda con 0 (+8)
  const TAG_X = 8;
  const tagText = scene.add.text(TAG_X, -h / 2 - 2, '', { fontFamily: FONT, fontSize: '17px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1);
  const contents = scene.add.container(0, 0, [glow, icon, ...(iconImg ? [iconImg] : []), tag, tagText]).setVisible(!awaitingArrival);
  c.add([g, contents]);
  const base = iconImg ? iconImg.scaleX : 1;
  c.setSize(w, h);
  if (!awaitingArrival) c.setInteractive({ useHandCursor: true });
  let pulse: Phaser.Tweens.Tween | null = null;

  const paint = () => {
    if (!c.active) return;
    const st = chestStatus(getPlayer() as never, gameClock.now());
    if (st.kind === 'none') return void c.destroy();
    const col = CHEST.colors[st.level];
    g.clear();
    // Tarjeta plana: sin sombra inferior 3D.
    g.fillStyle(NAVY, 1).fillPoints(modeShape(w, h, 5), true);
    g.fillStyle(0x0b1733, 0.97).fillPoints(modeShape(w, h), true);
    g.fillStyle(col, 0.22).fillPoints(modeBand(w, h, -h * 0.44, -h * 0.02, 6, 9), true);
    g.lineStyle(2.5, col, 0.95).strokePoints(modeShape(w, h), true, true);
    icon.clear();
    if (iconImg) iconImg.setTexture(CHEST_TEX[st.level]);
    else drawChestIcon(icon, 22);
    glow.setFillStyle(col, st.kind === 'ready' ? 0.4 : 0.12);
    tagText.setText(st.kind === 'ready' ? '¡ABRIR!' : formatChestTime(st.msLeft)).setColor(st.kind === 'ready' ? '#ffe680' : '#ffd23f');
    const tw = Math.max(80, tagText.width + 30);
    tag.clear();
    tag.fillStyle(NAVY, 1).fillRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);
    tag.lineStyle(2, st.kind === 'ready' ? 0xffe680 : GOLD, 1).strokeRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);
    if (st.kind === 'ready') {
      if (!pulse) {
        pulse = scene.tweens.add({ targets: [icon, glow], scale: { from: 1, to: 1.15 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        if (iconImg) scene.tweens.add({ targets: iconImg, scale: { from: base, to: base * 1.15 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else {
      pulse?.remove();
      pulse = null;
      icon.setScale(1);
      glow.setScale(1);
      if (iconImg) {
        scene.tweens.killTweensOf(iconImg);
        iconImg.setScale(base);
      }
    }
  };
  paint();
  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paint });
  // (07-12-2026, usuario) el cofre se mueve de vez en cuando (sacudida corta) mientras espera
  const wiggle = iconImg ? scene.time.addEvent({ delay: 3200, loop: true, callback: () => {
    if (!iconImg.active || !contents.visible || pulse) return;
    scene.tweens.add({ targets: iconImg, angle: { from: -9, to: 9 }, duration: 70, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => iconImg.setAngle(0) });
  } }) : null;
  c.once(Phaser.GameObjects.Events.DESTROY, () => {
    tick.remove();
    wiggle?.remove();
  });

  /** abre el cofre (skipWait: tras ver el anuncio) y muestra el premio; la card desaparece */
  const open = (skipWait: boolean) => {
    const now = gameClock.now();
    let got: { reward: ChestReward; level: number } | null = null;
    commit((s) => {
      const o = openChest(s as never, now, skipWait);
      if (!o) return { ok: false as const, error: 'not_ready' };
      got = { reward: o.reward, level: o.level };
      return { ok: true as const, state: o.state };
    });
    if (!got) return false;
    showChestReward(scene, got);
    if (c.active) scene.tweens.add({ targets: c, scale: 0, alpha: 0, duration: 260, ease: 'Back.easeIn', onComplete: () => c.destroy() });
    return true;
  };

  c.on('pointerup', () => {
    scene.tweens.add({ targets: c, scale: { from: 0.96, to: 1 }, duration: 200, ease: 'Back.easeOut' });
    const st = chestStatus(getPlayer() as never, gameClock.now());
    if (st.kind === 'none') return;
    if (st.kind === 'locked') return showOpenNow(scene, st.level, open, onToast);
    open(false);
  });
  return {
    card: c,
    reveal() {
      if (contents.visible) return;
      paint();
      if (!c.active) return;
      contents.setVisible(true);
      c.setInteractive({ useHandCursor: true });
    },
  };
}

/** Anuncio para abrir ya: en desarrollo sin anuncios se simula (como el DÍA TEST del premio diario). */
async function watchAd(): Promise<boolean> {
  if (canShowRewardedAds()) return showRewarded('chest_open_now');
  return import.meta.env.DEV;
}

/**
 * Cofre aún cerrado: ventana con el tiempo que falta y el botón ABRIR YA (anuncio). Completar el anuncio abre el cofre al
 * instante; cancelarlo o que falle no cambia nada. Se cierra tocando fuera o con la X.
 */
function showOpenNow(scene: Phaser.Scene, level: 0 | 1 | 2, open: (skipWait: boolean) => boolean, onToast: (m: string) => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const col = CHEST.colors[level];
  const root = scene.add.container(0, 0).setDepth(8500).setScrollFactor(0);
  const dim = scene.add.rectangle(0, 0, W, H, 0x020610, 0.8).setOrigin(0).setInteractive();
  const width = 480;
  const height = 580;
  const scale = Math.min(1, (W - 32) / width, (H - 32) / height);
  const card = scene.add.container(W / 2, (H - height * scale) / 2).setScale(scale);
  // (07-12-2026, usuario) sin borde: fondo con DEGRADADO del color de la rareza (claro arriba, profundo abajo), brillo arriba y rayos detrás del cofre
  const panel = scene.add.image(0, height / 2, chestPanelTex(scene, level, width, height));
  const box = scene.add.graphics();
  box.fillStyle(0x000000, 0.28).fillRoundedRect(-180, 262, 360, 120, 18);
  box.fillStyle(0xffffff, 0.06).fillRoundedRect(-180, 262, 360, 42, { tl: 18, tr: 18, bl: 0, br: 0 });
  const block = scene.add.zone(0, height / 2, width, height).setInteractive();
  const title = scene.add.text(0, 34, CHEST.names[level], { fontFamily: FONT, fontSize: '35px', color: '#ffffff', stroke: '#071124', strokeThickness: 5 }).setOrigin(0.5);
  const halo = scene.add.graphics({ x: 0, y: 146 }).setBlendMode(Phaser.BlendModes.ADD);
  drawFadingRays(halo, 12, 190, 0xffffff, 0.16, 0.05);
  halo.fillStyle(0xffffff, 0.14).fillCircle(0, 0, 76);
  halo.fillStyle(col, 0.22).fillCircle(0, 0, 58);
  scene.tweens.add({ targets: halo, angle: 360, duration: 14000, repeat: -1 });
  const shadow = scene.add.ellipse(0, 222, 150, 26, 0x000000, 0.3);
  const icon = chestImage(scene, 0, 146, 166, level);
  // flota despacio y, de vez en cuando, se sacude (como si quisiera abrirse)
  scene.tweens.add({ targets: icon, y: 138, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const shake = scene.time.addEvent({ delay: 2600, loop: true, callback: () => {
    if (!icon.active) return;
    scene.tweens.add({ targets: icon, angle: { from: -8, to: 8 }, duration: 65, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => icon.setAngle(0) });
  } });
  const sparks: Phaser.GameObjects.Star[] = [];
  for (let i = 0; i < 8; i++) {
    const sz = Phaser.Math.FloatBetween(3, 6);
    const sp = scene.add.star(Phaser.Math.Between(-200, 200), Phaser.Math.Between(70, 460), 4, sz * 0.4, sz, 0xffffff, 0.7).setBlendMode(Phaser.BlendModes.ADD);
    sparks.push(sp);
    scene.tweens.add({ targets: sp, y: sp.y - Phaser.Math.Between(40, 90), alpha: { from: 0.1, to: 0.8 }, angle: 180, duration: Phaser.Math.Between(1800, 3200), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500), ease: 'Sine.easeInOut' });
  }
  const timerLabel = scene.add.text(0, 300, '', { fontFamily: FONT, fontSize: '17px', color: '#ffffff', align: 'center' }).setFixedSize(360, 26).setAlign('center').setLetterSpacing(1.4).setOrigin(0.5);
  const time = scene.add.text(0, 348, '', { fontFamily: FONT, fontSize: '36px', color: '#ffffff', stroke: '#071124', strokeThickness: 5, align: 'center' }).setFixedSize(360, 48).setAlign('center').setOrigin(0.5);
  timerLabel.setAlpha(0.8);
  const hint = scene.add.text(0, 420, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#071124', strokeThickness: 4 }).setOrigin(0.5);
  let busy = false;
  const close = () => root.destroy();
  const btn = arcadeButton(scene, 0, 496, 334, 68, 'ABRIR YA', () => {
    if (!root.active || busy) return;
    const st = chestStatus(getPlayer() as never, gameClock.now());
    if (st.kind === 'none') return close();
    if (st.kind === 'ready') {
      if (open(false)) close();
      return;
    }
    busy = true;
    void watchAd().catch(() => false).then((earned) => {
      if (!root.active) return;
      busy = false;
      if (!earned) return onToast('Anuncio no disponible · inténtalo más tarde');
      if (open(true)) close();
    });
  }, { palette: 'blue', noShadow: true });
  const label = btn.getData('label') as Phaser.GameObjects.Text;
  const paintTime = () => {
    const st = chestStatus(getPlayer() as never, gameClock.now());
    if (st.kind === 'none') return close();
    const ready = st.kind === 'ready';
    timerLabel.setText(ready ? 'DISPONIBLE' : 'DISPONIBLE EN');
    time.setText(st.kind === 'locked' ? formatChestClock(st.msLeft) : '¡Listo para abrir!');
    hint.setText(ready ? '' : 'Mira un anuncio y ábrelo ahora');
    label.setText(ready ? 'ABRIR' : 'ABRIR YA');
  };
  const x = scene.add.container(width / 2 - 36, 36);
  // (07-12-2026, usuario) la X sola (sin círculo), con sombra para que se lea sobre el degradado
  const xg = scene.add.graphics();
  xg.lineStyle(7, 0x000000, 0.35).lineBetween(-12, -10, 12, 14).lineBetween(12, -10, -12, 14);
  xg.lineStyle(6, 0xffffff, 1).lineBetween(-12, -12, 12, 12).lineBetween(12, -12, -12, 12);
  x.add(xg);
  x.setSize(60, 60).setInteractive({ useHandCursor: true });
  x.on('pointerup', close);
  dim.on('pointerup', close);
  title.setStroke('#071124', 7);
  card.add([panel, block, halo, ...sparks, shadow, icon, title, box, timerLabel, time, hint, btn, x]);
  root.add([dim, card]);
  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paintTime });
  root.once(Phaser.GameObjects.Events.DESTROY, () => {
    tick.remove();
    shake.remove();
  });
  paintTime();
  card.setAlpha(0).setY(card.y + 12);
  scene.tweens.add({ targets: card, alpha: 1, y: card.y - 12, duration: 200, ease: 'Cubic.easeOut' });
}

/** (07-12-2026, usuario) Fondo de la ventana del cofre: degradado vertical del color de su rareza (claro arriba, oscuro abajo), esquinas redondeadas. */
function chestPanelTex(scene: Phaser.Scene, level: 0 | 1 | 2, w: number, h: number) {
  const key = `chest-panel-${level}-${w}x${h}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  const c = Phaser.Display.Color.IntegerToColor(CHEST.colors[level]);
  const mix = (k: number, to: number) => `rgb(${Math.round(c.red + (to - c.red) * k)},${Math.round(c.green + (to - c.green) * k)},${Math.round(c.blue + (to - c.blue) * k)})`;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  const lin = ctx.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, mix(0.25, 255));
  lin.addColorStop(0.35, mix(0, 0));
  lin.addColorStop(1, mix(0.78, 8));
  ctx.fillStyle = lin;
  ctx.fill();
  // brillo suave arriba al centro
  ctx.save();
  ctx.clip();
  const glow = ctx.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.3, w * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,0.28)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  tex.refresh();
  return key;
}

/** Ventana con el premio del cofre recién abierto (encima de todo; se cierra al tocar). */
function showChestReward(scene: Phaser.Scene, got: { reward: ChestReward; level: number }) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const col = CHEST.colors[got.level as 0 | 1 | 2];
  const root = scene.add.container(0, 0).setDepth(9500).setScrollFactor(0);
  const dim = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.88).setOrigin(0).setInteractive();
  root.add(dim);
  // (26-11-2026, usuario) presentación como premio de ruleta: rayos, el cofre y cada premio con su IMAGEN y su cantidad
  const cy = H * 0.34;
  const rays = scene.add.graphics({ x: W / 2, y: cy }).setBlendMode(Phaser.BlendModes.ADD);
  drawFadingRays(rays, 12, 300, col, 0.28, 0.12); // (26-11-2026, usuario) se difuminan al alejarse
  rays.fillStyle(col, 0.25).fillCircle(0, 0, 100);
  root.add(rays);
  scene.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
  const name = scene.add.text(W / 2, cy - 160, `¡${CHEST.names[got.level as 0 | 1 | 2]}!`, { fontFamily: FONT, fontSize: '50px', color: '#ffe680', stroke: '#0a1638', strokeThickness: 10 }).setOrigin(0.5);
  const icon = scene.add.container(W / 2, cy, [chestImage(scene, 0, 0, 190, got.level)]);
  root.add([name, icon]);
  for (const o of [name, icon]) o.setScale(0.3).setAlpha(0);
  scene.tweens.add({ targets: [name, icon], scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' });
  // premios: dinero (fardo), monedas y EXP, en fila
  const r = got.reward;
  const items: { key: 'cash' | 'coins' | 'xp'; value: number; label: string; css: string }[] = [];
  if (r.cash > 0) items.push({ key: 'cash', value: r.cash, label: 'DINERO', css: '#8dffad' });
  if (r.coins > 0) items.push({ key: 'coins', value: r.coins, label: 'MONEDAS', css: '#ffd23f' });
  if (r.xp > 0) items.push({ key: 'xp', value: r.xp, label: 'EXP', css: '#7ff0ff' });
  const cardW = Math.min(190, (W - 40) / Math.max(1, items.length) - 12);
  const rowY = cy + 210;
  items.forEach((it, i) => {
    const x = W / 2 + (i - (items.length - 1) / 2) * (cardW + 12);
    const c = scene.add.container(x, rowY);
    const g = scene.add.graphics();
    g.fillStyle(0x061b4c, 0.98).fillRoundedRect(-cardW / 2, -80, cardW, 160, 22);
    g.lineStyle(3, col, 1).strokeRoundedRect(-cardW / 2, -80, cardW, 160, 22);
    c.add(g);
    let art: Phaser.GameObjects.GameObject;
    if (it.key === 'cash' && scene.textures.exists('cash-pack')) {
      const im = scene.add.image(0, -24, 'cash-pack');
      art = im.setScale(70 / Math.max(im.width, im.height));
    } else if (it.key === 'coins' && scene.textures.exists('daily-coins-art')) {
      const im = scene.add.image(0, -24, 'daily-coins-art');
      art = im.setScale(76 / Math.max(im.width, im.height));
    } else if (it.key === 'coins') art = coinIcon(scene, 0, -24, 30);
    else art = scene.add.text(0, -24, 'EXP', { fontFamily: FONT, fontSize: '40px', color: it.css, stroke: '#0a1638', strokeThickness: 8 }).setOrigin(0.5);
    const amt = scene.add.text(0, 36, '+0', { fontFamily: FONT, fontSize: '32px', color: it.css, stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5);
    const lab = scene.add.text(0, 64, it.label, { fontFamily: FONT, fontSize: '15px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(1);
    c.add([art, amt, lab]);
    root.add(c);
    c.setScale(0.3).setAlpha(0);
    scene.tweens.add({ targets: c, scale: 1, alpha: 1, delay: 350 + i * 160, duration: 380, ease: 'Back.easeOut' });
    const n = { v: 0 };
    scene.tweens.add({ targets: n, v: it.value, delay: 450 + i * 160, duration: 700, ease: 'Cubic.easeOut', onUpdate: () => amt.setText('+' + Math.round(n.v).toLocaleString('es-CL')) });
  });
  if (r.item) root.add(scene.add.text(W / 2, rowY + 110, `¡${r.item.name.toUpperCase()}!`, { fontFamily: FONT, fontSize: '30px', color: '#ffe680', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5));
  const hint = scene.add.text(W / 2, H * 0.9, 'TOCA PARA CONTINUAR', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
  root.add(hint);
  scene.cameras.main.flash(200, 255, 230, 160);
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 200 });
  scene.time.delayedCall(900, () => {
    if (!root.active) return;
    scene.tweens.add({ targets: hint, alpha: { from: 0.4, to: 1 }, duration: 600, yoyo: true, repeat: -1 });
    dim.once('pointerup', () => scene.tweens.add({ targets: root, alpha: 0, duration: 200, onComplete: () => root.destroy() }));
  });
}
