import Phaser from 'phaser';
import type { ShopOffer } from '../domain/shopRotation';
import { drawCashIcon } from '../scenes/BattlePassScene';
import { fitText } from './fitText';
import { arcadeButton } from './modeButtons';
import { FONT } from './theme';

export function shopPurchasePanel(scene: Phaser.Scene, title: string, height: number, depth: number, animate = true) {
  const { width: W, height: H } = scene.scale;
  const root = scene.add.container(0, 0).setDepth(depth);
  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.72).setOrigin(0).setInteractive();
  const width = Math.min(560, W - 60);
  const panel = scene.add.container(W / 2, H / 2);
  const x = -width / 2;
  const y = -height / 2;
  const bg = scene.add.graphics();
  bg.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, width, height, 24);
  bg.lineStyle(8, 0xffc42e, 0.3).strokeRoundedRect(x, y, width, height, 24);
  bg.fillStyle(0x0b1733, 0.94).fillRoundedRect(x, y, width, height, 24);
  bg.fillStyle(0x1b2d5c, 0.45).fillRoundedRect(x + 3, y + 3, width - 6, 40, { tl: 21, tr: 21, bl: 0, br: 0 });
  bg.lineStyle(3, 0xffc42e, 1).strokeRoundedRect(x, y, width, height, 24);
  const heading = scene.add.text(0, y + 50, title, { fontFamily: FONT, fontSize: '38px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2);
  fitText(heading, width - 36);
  panel.add([bg, scene.add.zone(0, 0, width, height).setInteractive(), heading]);
  root.add([shade, panel]);
  shade.on('pointerdown', () => root.destroy());
  panel.setAlpha(0);
  if (animate) panel.setScale(0.85);
  scene.tweens.add({ targets: panel, ...(animate ? { scale: 1 } : {}), alpha: 1, duration: 220, ease: 'Back.easeOut' });
  return { root, panel, width };
}

export function shopCashIcon(scene: Phaser.Scene, x: number, y: number, size: number, amount = 1, big = false) {
  if (big && scene.textures.exists('cash-3')) {
    const src = scene.textures.get('cash-3').getSourceImage() as { width: number; height: number };
    const k = (size * 1.35) / Math.max(src.width, src.height);
    return scene.add.image(x, y - size * 0.06, 'cash-3').setDisplaySize(src.width * k, src.height * k);
  }
  const key = amount > 1 && scene.textures.exists('cash-pack') ? 'cash-pack' : 'cash-1';
  if (scene.textures.exists(key)) return scene.add.image(x, y, key).setDisplaySize(size, size);
  const g = scene.add.graphics({ x, y });
  drawCashIcon(g, size / 40);
  return g;
}

export function shopCashButton(scene: Phaser.Scene, y: number, w: number, price: number, dim: boolean, onClick: () => void, big = false, height = 48) {
  const c = scene.add.container(0, y);
  const h = height;
  const g = scene.add.graphics();
  g.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  g.fillStyle(dim ? 0x5a4a20 : 0xf29a0c, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.fillStyle(dim ? 0x6e5c2a : 0xffcc1f, 1).fillRoundedRect(-w / 2, -h / 2, w, h * 0.62, { tl: 14, tr: 14, bl: 6, br: 6 });
  g.fillStyle(0xffffff, dim ? 0.08 : 0.3).fillRoundedRect(-w / 2 + 8, -h / 2 + 4, w - 16, 8, 4);
  const text = scene.add.text(0, 0, price.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '24px', color: dim ? '#c9b98a' : '#0a1638' }).setOrigin(0, 0.5);
  const iw = big ? 44 : 30;
  const left = -(iw + text.width) / 2;
  const icon = shopCashIcon(scene, left + iw / 2 - 3, 0, 30, price, big);
  c.add([g, icon, text.setX(left + iw)]);
  c.setSize(w, h + 10).setInteractive({ useHandCursor: true });
  c.on('pointerup', () => {
    scene.tweens.add({ targets: c, scale: { from: 0.9, to: 1 }, duration: 200, ease: 'Back.easeOut' });
    onClick();
  });
  return c;
}

/**
 * (08-12-2026, usuario: "muy feo, debe incentivar a comprar") ¿COMPRAR?: arriba lo que compras GRANDE (la card de la Tienda, `art`) sobre rayos de luz
 * que giran y chispas; el nombre en dorado, la rebaja en una cinta, el precio grande en su píldora y lo que te queda. Abajo ¡COMPRAR! grande y latiendo
 * y AHORA NO, más chico. Sin `art`, el mismo diálogo con el billete grande.
 */
export function openCashConfirmation(scene: Phaser.Scene, options: {
  item: string; price: number; balance: number; depth: number; big?: boolean; discount?: ShopOffer['discount']; onBuy: () => void;
  /** (08-12-2026) dibuja lo que se compra (el poder, el efecto, el estilo…) centrado en (x, y), de size px como mucho */
  art?: (x: number, y: number, size: number) => Phaser.GameObjects.GameObject | undefined;
}) {
  const { item, price, depth, big, discount, onBuy, art } = options; // (08-12-2026, usuario) sin "te quedarán" (balance queda por compatibilidad)
  // (08-12-2026, usuario: "todo encima, falta espacio") alturas con aire: título 100 · dibujo · 34 · nombre · 56 · (rebaja 52) · precio · 52 · te quedan · 40 · botones 110
  const artH = 220;
  // (08-12-2026, usuario: "que no choque") el dibujo empieza a 110 (el título acaba ~top+75) y el nombre va 40 px bajo su hueco
  const height = 110 + artH + 40 + 60 + (discount ? 52 : 0) + 56 + 40 + 110;
  const top = -height / 2;
  const { root, panel, width } = shopPurchasePanel(scene, '¡DESBLOQUÉALO!', height, depth);
  // ---- lo que compras: el brillo suave y el dibujo
  const ay = top + 110 + artH / 2;
  // (08-12-2026, usuario) el brillo SUAVE de la card verde del ganador (MatchEndScene: degradado radial que late), en dorado, DENTRO de su hueco:
  // no toca el título de arriba ni el nombre de abajo
  const glow = scene.add.image(0, ay, softGlowTexture(scene)).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(artH * 1.0, artH * 0.85).setAlpha(0.6);
  const gsx = glow.scaleX;
  const gsy = glow.scaleY;
  scene.tweens.add({ targets: glow, alpha: { from: 0.4, to: 0.85 }, scaleX: { from: gsx * 0.94, to: gsx * 1.02 }, scaleY: { from: gsy * 0.94, to: gsy * 1.02 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  panel.add(glow);
  const artObj = art?.(0, ay, artH * 0.62);
  if (artObj) {
    // (08-12-2026, usuario) el DIBUJO del artículo (no la card), en el centro y flotando
    const holder = scene.add.container(0, 0, [artObj]).setData('buyArt', true);
    panel.add(holder);
    scene.tweens.add({ targets: holder, y: -5, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  } else panel.add(shopCashIcon(scene, 0, ay, 100, price, big));  // ---- nombre, rebaja y precio
  let y = top + 110 + artH + 40;
  const name = scene.add.text(0, y, item.toUpperCase(), { fontFamily: FONT, fontSize: '28px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
  fitText(name, width - 44);
  panel.add(name);
  y += 60;
  if (discount) {
    const original = discount.originalPrice.toLocaleString('es-CL');
    const saving = (discount.originalPrice - price).toLocaleString('es-CL');
    const rib = scene.add.graphics();
    rib.fillStyle(0x1f9a3c, 1).fillRoundedRect(-width / 2 + 40, y - 16, width - 80, 32, 16);
    const savings = scene.add.text(0, y, `−${discount.percent}% · ANTES ${original} · AHORRAS ${saving}`, { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);
    fitText(savings, width - 100);
    panel.add([rib, savings]);
    y += 52;
  }
  const pill = scene.add.graphics();
  pill.fillStyle(0x0a1638, 1).fillRoundedRect(-120, y - 28, 240, 56, 28).lineStyle(3, 0xffd23f, 1).strokeRoundedRect(-120, y - 28, 240, 56, 28);
  const pt = scene.add.text(14, y, price.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '38px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
  const pi = shopCashIcon(scene, pt.x - pt.width / 2 - 26, y, 40, price, big);
  panel.add([pill, pi, pt]);
  // ---- botones: ¡COMPRAR! grande que late; AHORA NO chico
  const by = height / 2 - 66;
  const bwBuy = (width - 70) * 0.6;
  const bwNo = (width - 70) * 0.4;
  // (08-12-2026, usuario) botones de lados RECTOS (sin la diagonal del arcade)
  panel.add(arcadeButton(scene, -width / 2 + 25 + bwNo / 2, by, bwNo, 64, 'AHORA NO', () => root.destroy(), { palette: 'blue', shape: 'rounded' }));
  const buy = arcadeButton(scene, width / 2 - 25 - bwBuy / 2, by, bwBuy, 80, '¡COMPRAR!', () => {
    if (!root.active) return;
    root.destroy();
    onBuy();
  }, { palette: 'yellow', noShadow: true, shape: 'rounded' }); // (08-12-2026, usuario) sin la sombra 3D
  panel.add(buy);
  // (15-12-2026, usuario) el dibujo de lo que se compra va POR ENCIMA de todo el diálogo (si se sale del borde, se ve sobre él)
  const artHolder = panel.list.find((o) => o.getData?.('buyArt'));
  if (artHolder) panel.bringToTop(artHolder);
  scene.tweens.add({ targets: buy, scale: { from: 1, to: 1.06 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 400 });
  return root;
}

/**
 * (08-12-2026, usuario) ¡COMPRADO!: el texto GRANDE y debajo lo que compraste (`art`) con un brillo que late y destellos; la pantalla vibra un poco.
 */
export function playBoughtFx(scene: Phaser.Scene, art: ((x: number, y: number, size: number) => Phaser.GameObjects.GameObject | undefined) | undefined, depth = 9000) {
  const { width: W, height: H } = scene.scale;
  const cy = H * 0.36;
  scene.cameras.main.shake(260, 0.008);
  navigator.vibrate?.([40, 30, 60]);
  const root = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.55).setOrigin(0).setAlpha(0);
  const t = scene.add.text(W / 2, cy, '¡COMPRADO!', { fontFamily: FONT, fontSize: '84px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 12 }).setOrigin(0.5).setScale(0);
  if (t.width > W - 30) t.setFontSize(Math.floor(84 * (W - 30) / t.width));
  root.add([dim]);
  const iy = cy + 70 + 150; // (08-12-2026) el brillo no toca el ¡COMPRADO!
  const obj = art?.(0, 0, 240);
  if (obj) {
    const glow = scene.add.image(W / 2, iy, softGlowTexture(scene)).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(320, 260).setAlpha(0.35);
    const g0 = { sx: glow.scaleX, sy: glow.scaleY };
    glow.setScale(g0.sx * 0.3, g0.sy * 0.3);
    const holder = scene.add.container(W / 2, iy, [obj]).setScale(0);
    const flash = scene.add.circle(W / 2, iy, 120, 0xffffff, 0).setBlendMode(Phaser.BlendModes.ADD);
    root.add([glow, holder, flash]);
    scene.tweens.add({ targets: holder, scale: 1, duration: 420, delay: 150, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: glow, scaleX: g0.sx, scaleY: g0.sy, alpha: 0.8, duration: 420, delay: 150, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: glow, alpha: { from: 0.8, to: 0.45 }, scaleX: { from: g0.sx, to: g0.sx * 1.06 }, scaleY: { from: g0.sy, to: g0.sy * 1.06 }, duration: 800, yoyo: true, repeat: 1, delay: 570, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: flash, alpha: { from: 0.7, to: 0 }, scale: { from: 0.6, to: 1.4 }, duration: 450, delay: 520, repeat: 1, repeatDelay: 200 });
  }
  root.add(t);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 200 });
  scene.tweens.add({ targets: t, scale: 1, duration: 380, ease: 'Back.easeOut', easeParams: [2.2] });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const st = scene.add.star(W / 2, cy, 5, 6, 14, Phaser.Utils.Array.GetRandom([0xffd23f, 0xffffff, 0x6fd0ff])).setBlendMode(Phaser.BlendModes.ADD);
    root.add(st);
    scene.tweens.add({ targets: st, x: W / 2 + Math.cos(a) * 280, y: cy + Math.sin(a) * 220, angle: 300, alpha: 0, duration: 800, ease: 'Cubic.easeOut' });
  }
  scene.tweens.add({ targets: root, alpha: 0, delay: 2000, duration: 400, onComplete: () => root.destroy() });
  return root;
}

/** (08-12-2026) brillo suave dorado (degradado radial), el mismo estilo que el del personaje ganador de MatchEndScene ('end-soft-glow', allí verde) */
function softGlowTexture(scene: Phaser.Scene) {
  const key = 'shop-soft-glow';
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, 256, 256);
  const g = t?.getContext();
  if (t && g) {
    const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,245,200,0.95)');
    rg.addColorStop(0.3, 'rgba(255,214,90,0.6)');
    rg.addColorStop(0.65, 'rgba(240,170,40,0.2)');
    rg.addColorStop(1, 'rgba(220,150,20,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 256, 256);
    t.refresh();
  }
  return key;
}
