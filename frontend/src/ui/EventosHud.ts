import Phaser from 'phaser';
import { FONT } from './theme';
import type { EventosRun } from '../logic/eventos/EventosRun';
import type { RetoDef } from '../domain/eventosConfig';

/**
 * (08-12-2026, usuario) HUD de EVENTOS en el partido: ficha "RETOS n/m" (arriba a la izquierda) que abre / cierra el panel con todos los
 * retos y su progreso, y el aviso "¡RETO!" cada vez que se cumple uno. El partido sigue mientras el panel está abierto.
 */
const NAVY = 0x0b1733;
const GOLD = 0xffc42e;

export class EventosHud {
  private chip: Phaser.GameObjects.Container;
  private chipText: Phaser.GameObjects.Text;
  private panel: Phaser.GameObjects.Container | null = null;
  private toastQ: RetoDef[] = [];
  private toastBusy = false;

  constructor(private scene: Phaser.Scene, private run: EventosRun) {
    const c = scene.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-62, -18, 124, 40, 20);
    g.fillStyle(NAVY, 0.95).fillRoundedRect(-62, -21, 124, 40, 20);
    g.lineStyle(2.5, GOLD, 0.9).strokeRoundedRect(-62, -21, 124, 40, 20);
    this.chipText = scene.add.text(0, -1, '', { fontFamily: FONT, fontSize: '19px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    c.add([g, this.chipText]);
    c.setSize(124, 44).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggle();
    });
    this.chip = c;
    this.refresh();
  }

  setPosition(x: number, y: number) {
    this.chip.setPosition(x, y);
  }

  setVisible(on: boolean) {
    this.chip.setVisible(on);
    if (!on) this.closePanel();
  }

  refresh() {
    this.chipText.setText(`RETOS ${this.run.done.size}/${this.run.retos.length}`);
    if (this.panel) {
      this.closePanel();
      this.openPanel();
    }
  }

  /** Muestra los retos recién cumplidos (run.fresh). Llamar cada fotograma. */
  tick() {
    if (!this.run.fresh.length) return;
    this.toastQ.push(...this.run.fresh.splice(0));
    this.refresh();
    this.scene.tweens.add({ targets: this.chip, scale: { from: 1.25, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    if (!this.toastBusy) this.nextToast();
  }

  private nextToast() {
    const r = this.toastQ.shift();
    if (!r || !this.scene.sys.isActive()) {
      this.toastBusy = false;
      return;
    }
    this.toastBusy = true;
    const W = this.scene.scale.width;
    const H = this.scene.scale.height;
    const c = this.scene.add.container(W / 2, H * 0.24).setScrollFactor(0).setDepth(6070).setScale(0.4).setAlpha(0);
    const title = this.scene.add.text(0, -16, '¡RETO CUMPLIDO!', { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#2a1600', strokeThickness: 5 }).setOrigin(0.5);
    const name = this.scene.add.text(0, 14, r.name.toUpperCase(), { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
    const w = Math.max(title.width, name.width) + 56;
    const g = this.scene.add.graphics();
    g.fillStyle(NAVY, 0.94).fillRoundedRect(-w / 2, -40, w, 80, 22);
    g.lineStyle(3, GOLD, 1).strokeRoundedRect(-w / 2, -40, w, 80, 22);
    c.add([g, title, name]);
    this.scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: c, alpha: 0, y: c.y - 24, delay: 1500, duration: 260,
      onComplete: () => {
        c.destroy();
        this.scene.time.delayedCall(120, () => this.nextToast());
      },
    });
  }

  private toggle() {
    if (this.panel) this.closePanel();
    else this.openPanel();
  }

  private closePanel() {
    this.panel?.destroy();
    this.panel = null;
  }

  private openPanel() {
    const W = this.scene.scale.width;
    const rows = this.run.retos;
    const rowH = 30;
    const w = Math.min(460, W - 40);
    const h = 64 + rows.length * rowH + 14;
    const c = this.scene.add.container(W / 2, 190).setScrollFactor(0).setDepth(7000); // sobre el marcador del centro
    const g = this.scene.add.graphics();
    g.fillStyle(NAVY, 0.95).fillRoundedRect(-w / 2, 0, w, h, 20);
    g.lineStyle(3, GOLD, 0.9).strokeRoundedRect(-w / 2, 0, w, h, 20);
    c.add(g);
    c.add(this.scene.add.text(0, 30, `RETOS ${this.run.done.size}/${rows.length}`, { fontFamily: FONT, fontSize: '26px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5));
    rows.forEach((r, i) => {
      const y = 64 + i * rowH + rowH / 2;
      const done = this.run.done.has(r.id);
      const mark = this.scene.add.graphics({ x: -w / 2 + 34, y });
      if (done) mark.fillStyle(0x3ccf5a, 1).fillCircle(0, 0, 10).lineStyle(3, 0xffffff, 1).beginPath().moveTo(-5, 0).lineTo(-1, 4).lineTo(6, -4).strokePath();
      else mark.lineStyle(2, 0x7f93bf, 1).strokeCircle(0, 0, 9);
      c.add(mark);
      c.add(this.scene.add.text(-w / 2 + 56, y, r.name, { fontFamily: FONT, fontSize: '19px', color: done ? '#ffffff' : '#9fb0d6' }).setOrigin(0, 0.5));
    });
    // tocar el panel lo cierra
    const hit = this.scene.add.zone(0, h / 2, w, h).setInteractive();
    hit.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.closePanel();
    });
    c.add(hit);
    this.panel = c;
  }

  destroy() {
    this.closePanel();
    this.chip.destroy();
  }
}
