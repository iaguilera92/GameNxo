import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { clpLabel } from '../domain/shopCatalog';
import { drawCashIcon } from '../scenes/BattlePassScene';

/**
 * (usuario) Los dos botones de COMPRAR de la Tienda (los de VER EN ACCIÓN, ui/ShopPreviewDialog.ts), lado a lado dentro de `parent`, centrados en
 * (`cx`, `cy`) y con `totalW` de ancho: DINERO VIRTUAL (píldora amarilla con el billete) y DINERO REAL (ticket verde, "PRÓXIMAMENTE" hasta que haya
 * pasarela de pago). Solo dibuja y avisa del toque: la compra la valida quien llama (domain/operations.ts).
 */
export interface BuyButtonsOpts {
  price: number;
  clp: number;
  /** el botón de dinero virtual sale apagado (saldo o nivel insuficiente) */
  priceDim?: boolean;
  onCash: () => void;
  onReal: () => void;
}

export function addBuyButtons(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, cx: number, cy: number, totalW: number, o: BuyButtonsOpts) {
  const gap = 16;
  const bw = (totalW - gap) / 2;
  const h = 68;
  const press = (c: Phaser.GameObjects.Container, fn: () => void) => {
    c.setSize(bw, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => scene.tweens.add({ targets: c, scale: 0.94, duration: 70, ease: 'Quad.easeOut' }));
    c.on('pointerout', () => scene.tweens.add({ targets: c, scale: 1, duration: 120, ease: 'Quad.easeOut' }));
    c.on('pointerup', () => {
      scene.tweens.add({ targets: c, scale: 1, duration: 200, ease: 'Back.easeOut' });
      fn();
    });
  };

  // DINERO VIRTUAL: píldora amarilla con la insignia del billete; "COMPRAR" chico y la cifra grande
  const c = scene.add.container(cx - gap / 2 - bw / 2, cy);
  const g = scene.add.graphics();
  const dim = !!o.priceDim;
  g.fillStyle(0x0a1638, 1).fillRoundedRect(-bw / 2 - 3, -h / 2 - 3, bw + 6, h + 6, h / 2 + 3);
  g.fillStyle(dim ? 0x5a4a20 : 0xf29a0c, 1).fillRoundedRect(-bw / 2, -h / 2, bw, h, h / 2);
  g.fillStyle(dim ? 0x6e5c2a : 0xffcc1f, 1).fillRoundedRect(-bw / 2 + 4, -h / 2 + 3, bw - 8, h * 0.55, { tl: h / 2 - 3, tr: h / 2 - 3, bl: 12, br: 12 });
  g.fillStyle(0xffffff, dim ? 0.08 : 0.3).fillRoundedRect(-bw / 2 + 30, -h / 2 + 7, bw - 60, 8, 4);
  const bx = -bw / 2 + h / 2;
  g.fillStyle(0x0a1638, 1).fillCircle(bx, 0, h / 2 - 7);
  g.lineStyle(3, dim ? 0x8a7840 : 0xffe680, 1).strokeCircle(bx, 0, h / 2 - 7);
  let icon: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
  const ck = scene.textures.exists('cash-pack') ? 'cash-pack' : 'cash-1';
  if (scene.textures.exists(ck)) icon = scene.add.image(bx, 0, ck).setDisplaySize(36, 36);
  else drawCashIcon((icon = scene.add.graphics({ x: bx, y: 0 })), 0.85);
  const tx = bx + h / 2 - 2;
  const area = bw - (tx + bw / 2) - 16;
  const t1 = scene.add.text(tx + area / 2, -16, 'COMPRAR', { fontFamily: FONT, fontSize: '13px', color: dim ? '#c9b98a' : '#7a4a00' }).setOrigin(0.5).setLetterSpacing(2);
  const t2 = scene.add.text(tx + area / 2, 9, o.price.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '30px', color: dim ? '#c9b98a' : '#0a1638' }).setOrigin(0.5);
  fitText(t2, area);
  c.add([g, icon, t1, t2]);
  press(c, o.onCash);
  parent.add(c);

  // DINERO REAL: ticket verde de esquinas cortadas con la talonera oscura del "$"
  const rc = scene.add.container(cx + gap / 2 + bw / 2, cy);
  const rg = scene.add.graphics();
  const cut = 16;
  const hw = bw / 2;
  const hh = h / 2;
  const poly = (ox: number) => [
    { x: -hw - ox + cut, y: -hh - ox }, { x: hw + ox - cut, y: -hh - ox }, { x: hw + ox, y: -hh - ox + cut }, { x: hw + ox, y: hh + ox - cut },
    { x: hw + ox - cut, y: hh + ox }, { x: -hw - ox + cut, y: hh + ox }, { x: -hw - ox, y: hh + ox - cut }, { x: -hw - ox, y: -hh - ox + cut },
  ];
  rg.fillStyle(0x0a1638, 1).fillPoints(poly(3), true);
  rg.fillStyle(0x1f9a3c, 1).fillPoints(poly(0), true);
  rg.fillStyle(0x4cd964, 1).fillPoints([{ x: -hw + cut, y: -hh }, { x: hw - cut, y: -hh }, { x: hw, y: -hh + cut }, { x: hw, y: 2 }, { x: -hw, y: 2 }, { x: -hw, y: -hh + cut }], true);
  rg.fillStyle(0xffffff, 0.28).fillRoundedRect(-hw + 90, -hh + 6, bw - 130, 8, 4);
  const stub = 64;
  rg.fillStyle(0x0f5a24, 1).fillPoints([{ x: -hw + cut, y: -hh }, { x: -hw + stub + 12, y: -hh }, { x: -hw + stub - 12, y: hh }, { x: -hw + cut, y: hh }, { x: -hw, y: hh - cut }, { x: -hw, y: -hh + cut }], true);
  for (let k = 0; k < 6; k++) rg.fillStyle(0xbff5c8, 0.9).fillRect(-hw + stub + 12 - (24 * (8 + k * 10)) / h - 5, -hh + 6 + k * 10, 3, 5);
  const dollar = scene.add.text(-hw + 30, 0, '$', { fontFamily: FONT, fontSize: '38px', color: '#d8ffe0', stroke: '#06381a', strokeThickness: 5 }).setOrigin(0.5);
  const rtx = -hw + stub + 12;
  const rarea = hw - rtx - 14;
  const r1 = scene.add.text(rtx + rarea / 2, -16, 'PRÓXIMAMENTE', { fontFamily: FONT, fontSize: '13px', color: '#0d4a1f' }).setOrigin(0.5).setLetterSpacing(1);
  fitText(r1, rarea);
  const r2 = scene.add.text(rtx + rarea / 2, 9, clpLabel(o.clp), { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 5 }).setOrigin(0.5);
  fitText(r2, rarea);
  rc.add([rg, dollar, r1, r2]);
  press(rc, o.onReal);
  parent.add(rc);
  return [c, rc];
}
