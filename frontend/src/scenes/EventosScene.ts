import Phaser from 'phaser';
import { queuePortraitLoads } from '../characters/portrait';
import { EVENTOS, type EventoMap } from '../domain/eventosConfig';
import { uiSound } from '../fx/uiSound';
import { arcadeButton } from '../ui/modeButtons';
import { fitText } from '../ui/fitText';
import { FONT, restartOnResize } from '../ui/theme';
import { backButton, stadiumBg } from '../ui/ui';
import { AMBIENTES, queueAmbiente } from '../view/CourtView';

/**
 * (08-12-2026, usuario) EVENTOS (botón TORNEO del menú): lista de mapas con dificultades extra. Cada mapa se juega como un TIEBREAK
 * contra el bot (domain/eventosConfig.ts). No da ni gasta monedas y no cuenta para la liga.
 */
const NAVY = 0x0b1733;
const GOLD = 0xffc42e;

export class EventosScene extends Phaser.Scene {
  static readonly KEY = 'Eventos';

  constructor() {
    super(EventosScene.KEY);
  }

  preload() {
    queuePortraitLoads(this.load); // (09-12-2026, memoria) el partido libera los retratos que no usa: se vuelven a pedir aquí (pantalla VS)
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    // la imagen de cada mapa (la misma del partido: ya queda cargada para jugar)
    for (const m of EVENTOS.maps) queueAmbiente(this.load, m.ambiente);
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    restartOnResize(this);
    this.cameras.main.fadeIn(200, 0, 0, 0);
    stadiumBg(this, 0.62);
    const back = () => {
      uiSound(this, 'back');
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    };
    backButton(this, 54, 54, back);
    this.input.keyboard?.on('keydown-ESC', back);

    this.add.text(W / 2, 56, 'EVENTOS', { fontFamily: FONT, fontSize: '46px', color: '#ffd23f', stroke: '#2a1600', strokeThickness: 8 }).setOrigin(0.5).setLetterSpacing(3);
    // Las dos opciones van apiladas debajo del título, con idénticas dimensiones.
    const gap = 18;
    const cardW = Math.min(620, W - 48);
    const cardH = Math.min(360, Math.max(240, (H - 190 - gap) / 2));
    const top = 112;
    const centerX = W / 2;
    const m = EVENTOS.maps[0];
    if (m) this.mapCard(m, centerX, top, cardW, cardH);
    const upcoming = EVENTOS.upcoming[0];
    if (upcoming) this.soonCard(upcoming, centerX, top + cardH + gap, cardW, cardH, m?.ambiente);
  }

  /** Card del Cooperativo: mismo tamaño que el mapa activo, con estado PRÓXIMAMENTE. */
  private soonCard(u: (typeof EVENTOS.upcoming)[number], x: number, top: number, w: number, h: number, ambiente?: string) {
    const c = this.add.container(x, top + h / 2);
    const g = this.add.graphics();
    const amb = ambiente && AMBIENTES.find((a) => a.key === ambiente);
    if (amb && this.textures.exists(amb.key)) {
      const img = this.add.image(0, 0, amb.key, '__BASE').setOrigin(0.5);
      img.setScale(Math.max(w / img.width, h / img.height));
      const mask = this.roundMask(x, top, w, h, 24);
      img.setMask(mask.createGeometryMask());
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => mask.destroy());
      c.add(img);
    }
    g.fillGradientStyle(0x08122c, 0x08122c, 0x08122c, 0x080c20, 0.16).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.fillStyle(0x08122c, 0.12).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.fillStyle(0x000000, 0.32).fillRoundedRect(-w / 2 + 3, -h / 2 + 6, w, h, 24);
    g.lineStyle(3, u.color, 0.72).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    c.add(g);
    const title = this.add.text(0, -24, u.name, { fontFamily: FONT, fontSize: '38px', color: u.css, stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(2);
    fitText(title, w - 40);
    c.add(title);
    const pill = this.add.graphics();
    pill.fillStyle(0x0a112a, 0.9).fillRoundedRect(-110, 34, 220, 38, 19);
    pill.lineStyle(2, GOLD, 0.85).strokeRoundedRect(-110, 34, 220, 38, 19);
    c.add([pill, this.add.text(0, 53, 'PRÓXIMAMENTE', { fontFamily: FONT, fontSize: '17px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1)]);
    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      uiSound(this, 'tap');
      this.tweens.add({ targets: c, scale: { from: 1, to: 0.98 }, duration: 90, yoyo: true, repeat: 1 });
    });
    c.add(hit);
  }

  /** Tarjeta del mapa activo: ambiente a pantalla completa, título y acción. */
  private mapCard(m: EventoMap, x: number, top: number, w: number, h: number) {
    // El ambiente ocupa toda la tarjeta; se recorta para llenar sin deformar la cancha.
    const amb = AMBIENTES.find((a) => a.key === m.ambiente);
    if (amb && this.textures.exists(amb.key)) {
      // El volcán queda en la franja superior del arte vertical. Recortarlo al centro mostraba
      // solo el suelo; usamos una ventana panorámica desde arriba para que el volcán se vea en la card.
      // (15-12-2026, usuario) la imagen llena TODA la card: escala pareja por el ancho y ventana desde arriba (antes setDisplaySize estiraba
      // la imagen entera y el recorte quedaba en una franja chica de la card)
      const img = this.add.image(x - w / 2, top, amb.key).setOrigin(0, 0);
      const k = w / img.width;
      img.setCrop(0, 0, img.width, Math.min(img.height, h / k)).setScale(k);
      const shape = this.roundMask(x, top, w, h, 24);
      img.setMask(shape.createGeometryMask());
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shape.destroy());
    }
    const c = this.add.container(x, top + h / 2);
    const g = this.add.graphics();
    // Overlay ligero para legibilidad, sin tapar el volcán.
    g.fillGradientStyle(NAVY, NAVY, 0x080d20, 0x080d20, 0.08).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.fillStyle(0x000000, 0.05).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    c.add(g);
    const edge = this.add.graphics();
    edge.lineStyle(3, m.color, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    edge.lineStyle(1.5, GOLD, 0.4).strokeRoundedRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 18);
    c.add(edge);
    const title = this.add.text(0, -4, m.name, { fontFamily: FONT, fontSize: '42px', color: m.css, stroke: '#2a0a00', strokeThickness: 8 }).setOrigin(0.5).setLetterSpacing(4);
    fitText(title, w - 40);
    c.add(title);
    arcadeButton(this, x, top + h - 58, Math.min(300, w - 48), 76, 'JUGAR', () => {
      uiSound(this, 'play');
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Matchmaking', { eventos: m.id, from: 'Eventos' }));
    }, { palette: 'yellow', noShadow: true });
  }

  private roundMask(x: number, top: number, w: number, h: number, radius: number) {
    return this.make.graphics({}, false).fillStyle(0xffffff).fillRoundedRect(x - w / 2, top, w, h, radius);
  }
}
