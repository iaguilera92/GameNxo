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

export function shopCashButton(scene: Phaser.Scene, y: number, w: number, price: number, dim: boolean, onClick: () => void, big = false) {
  const c = scene.add.container(0, y);
  const h = 48;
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

export function openCashConfirmation(scene: Phaser.Scene, options: {
  item: string; price: number; balance: number; depth: number; big?: boolean; discount?: ShopOffer['discount']; onBuy: () => void;
}) {
  const { item, price, balance, depth, big, discount, onBuy } = options;
  const height = discount ? 370 : 330;
  const top = -height / 2;
  const { root, panel, width } = shopPurchasePanel(scene, '¿COMPRAR?', height, depth);
  const name = scene.add.text(0, top + 104, item, { fontFamily: FONT, fontSize: '26px', color: '#dbe5ff' }).setOrigin(0.5);
  fitText(name, width - 44);
  if (discount) {
    const original = discount.originalPrice.toLocaleString('es-CL');
    const saving = (discount.originalPrice - price).toLocaleString('es-CL');
    const savings = scene.add.text(0, top + 140, `ANTES ${original} · −${discount.percent}% · AHORRAS ${saving}`, {
      fontFamily: FONT, fontSize: '18px', color: '#83f5d2',
    }).setOrigin(0.5);
    fitText(savings, width - 44);
    panel.add(savings);
  }
  const priceY = top + (discount ? 179 : 158);
  panel.add([name,
    shopCashIcon(scene, big ? -54 : -46, priceY, 40, price, big),
    scene.add.text(-22, priceY, price.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '32px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0, 0.5),
    scene.add.text(0, priceY + 38, `Te quedarán ${(balance - price).toLocaleString('es-CL')} de dinero`, { fontFamily: FONT, fontSize: '17px', color: '#7f93bf' }).setOrigin(0.5),
  ]);
  const bw = (width - 70) / 2;
  const by = height / 2 - 62;
  panel.add(arcadeButton(scene, -bw / 2 - 10, by, bw, 76, 'CANCELAR', () => root.destroy(), { palette: 'blue' }));
  panel.add(arcadeButton(scene, bw / 2 + 10, by, bw, 76, 'COMPRAR', () => {
    if (!root.active) return;
    root.destroy();
    onBuy();
  }, { palette: 'yellow' }));
  return root;
}
