import Phaser from 'phaser';
import { queuePortraitLoads } from '../characters/portrait';
import { EVENTOS, activeRetos, type EventoMap } from '../domain/eventosConfig';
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
    const sub = this.add.text(W / 2, 104, `TIEBREAK A ${EVENTOS.tiebreak.points} · DIFICULTADES EXTRA`, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5).setLetterSpacing(1);
    fitText(sub, W - 40);
    const note = this.add.text(W / 2, 134, 'Práctica: sin monedas y no cuenta para la liga', { fontFamily: FONT, fontSize: '16px', color: '#b9c8ec' }).setOrigin(0.5);
    fitText(note, W - 40);

    // (08-12-2026, usuario) dos cards: CANCHA EXTREMA (se juega) y COOPERATIVO (próximamente)
    let y = 172;
    for (const m of EVENTOS.maps) y = this.mapCard(m, W, y) + 22;
    for (const u of EVENTOS.upcoming) y = this.soonCard(u, W, y) + 22;
    void H;
  }

  /** Card de un modo que aún no se juega: apagada, con candado y PRÓXIMAMENTE. */
  private soonCard(u: (typeof EVENTOS.upcoming)[number], W: number, top: number) {
    const w = Math.min(620, W - 40);
    const h = 170;
    const c = this.add.container(W / 2, top);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2 + 3, 6, w, h, 24);
    g.fillGradientStyle(0x1b2a55, 0x16224a, 0x0d1533, 0x0a112a, 0.96).fillRoundedRect(-w / 2, 0, w, h, 24);
    g.lineStyle(3, u.color, 0.55).strokeRoundedRect(-w / 2, 0, w, h, 24);
    // dos siluetas de raqueta cruzadas (equipo), apagadas
    const ic = this.add.graphics({ x: -w / 2 + 92, y: h / 2 });
    for (const s of [-1, 1]) {
      ic.lineStyle(7, 0x5b6f9e, 1).strokeEllipse(s * 18, -14, 44, 58);
      ic.lineStyle(9, 0x5b6f9e, 1).lineBetween(s * 10, 12, s * -14, 44);
    }
    ic.fillStyle(0x0a112a, 1).fillCircle(0, 6, 22);
    ic.fillStyle(0xc9d4ef, 1).fillRoundedRect(-11, 2, 22, 18, 4);
    ic.lineStyle(4, 0xc9d4ef, 1).beginPath().arc(0, 2, 7, Math.PI, 0).strokePath();
    c.add([g, ic]);
    const tx = -w / 2 + 180;
    c.add(this.add.text(tx, 52, u.name, { fontFamily: FONT, fontSize: '34px', color: u.css, stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0, 0.5).setLetterSpacing(2));
    const d = this.add.text(tx, 92, u.desc, { fontFamily: FONT, fontSize: '18px', color: '#b9c8ec', wordWrap: { width: w - 200 } }).setOrigin(0, 0.5);
    c.add(d);
    const pill = this.add.graphics();
    pill.fillStyle(0x0a112a, 1).fillRoundedRect(tx, 116, 190, 34, 17);
    pill.lineStyle(2, GOLD, 0.8).strokeRoundedRect(tx, 116, 190, 34, 17);
    c.add([pill, this.add.text(tx + 95, 133, 'PRÓXIMAMENTE', { fontFamily: FONT, fontSize: '17px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1)]);
    const hit = this.add.zone(0, h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      uiSound(this, 'tap');
      this.tweens.add({ targets: c, x: { from: W / 2 - 6, to: W / 2 }, duration: 260, ease: 'Elastic.easeOut' });
    });
    c.add(hit);
    return top + h;
  }

  /** Tarjeta de un mapa. Devuelve dónde termina (y). */
  private mapCard(m: EventoMap, W: number, top: number) {
    const w = Math.min(620, W - 40);
    const h = 430;
    const c = this.add.container(W / 2, top);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2 + 3, 6, w, h, 24);
    g.fillStyle(NAVY, 0.94).fillRoundedRect(-w / 2, 0, w, h, 24);
    c.add(g);
    // (08-12-2026, usuario) arriba, el AMBIENTE del mapa (su imagen: volcán, lava y gradas), recortado con las esquinas redondeadas
    const amb = AMBIENTES.find((a) => a.key === m.ambiente);
    const thumbH = 212;
    if (amb && this.textures.exists(amb.key)) {
      const img = this.add.image(0, 8, amb.key, '__BASE').setOrigin(0.5, 0);
      const k = (w - 16) / img.width;
      img.setScale(k);
      const shape = this.make.graphics({}, false).fillStyle(0xffffff).fillRoundedRect(W / 2 - w / 2 + 8, top + 8, w - 16, thumbH, { tl: 18, tr: 18, bl: 6, br: 6 });
      img.setMask(shape.createGeometryMask());
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shape.destroy());
      c.add(img);
      const fade = this.add.graphics();
      fade.fillGradientStyle(NAVY, NAVY, NAVY, NAVY, 0, 0, 1, 1).fillRect(-w / 2 + 8, 8 + thumbH - 70, w - 16, 70);
      c.add(fade);
    }
    // vista de la cancha con lava (dibujo) sobre el piso de la imagen
    c.add(this.lavaPreview(0, 150, w - 150, 110, m.color));
    const edge = this.add.graphics();
    edge.lineStyle(3, m.color, 1).strokeRoundedRect(-w / 2, 0, w, h, 24);
    edge.lineStyle(1.5, GOLD, 0.4).strokeRoundedRect(-w / 2 + 7, 7, w - 14, h - 14, 18);
    c.add(edge);
    c.add(this.add.text(0, 230, m.name, { fontFamily: FONT, fontSize: '42px', color: m.css, stroke: '#2a0a00', strokeThickness: 8 }).setOrigin(0.5).setLetterSpacing(4));
    const d = this.add.text(0, 270, m.desc, { fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center', wordWrap: { width: w - 60 } }).setOrigin(0.5, 0);
    c.add(d);
    // dificultades y retos
    const L = EVENTOS.lava;
    const tags = [L.tiles.enabled ? 'BALDOSAS DE LAVA' : '', L.puddles.enabled ? 'CHARCOS' : '', EVENTOS.flip.enabled ? 'GIRO DE CANCHA' : '', `${activeRetos().length} RETOS`].filter(Boolean);
    const tagText = this.add.text(0, 322, tags.join('  ·  '), { fontFamily: FONT, fontSize: '15px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1);
    fitText(tagText, w - 40);
    c.add(tagText);
    arcadeButton(this, W / 2, top + 378, Math.min(300, w - 80), 78, 'JUGAR', () => {
      uiSound(this, 'play');
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Matchmaking', { eventos: m.id, from: 'Eventos' }));
    }, { palette: 'yellow' });
    return top + h;
  }

  /** Mini cancha en perspectiva con baldosas encendidas y un charco. */
  private lavaPreview(cx: number, cy: number, w: number, h: number, col: number) {
    const g = this.add.graphics({ x: cx, y: cy });
    const topW = w * 0.55;
    const pt = (u: number, v: number) => {
      // u = 0..1 a lo ancho, v = 0 (fondo) .. 1 (cerca)
      const half = (topW + (w - topW) * v) / 2;
      return new Phaser.Math.Vector2(-half + u * half * 2, -h / 2 + v * h);
    };
    const quad = (u0: number, v0: number, u1: number, v1: number) => [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)];
    g.fillStyle(0x2a3550, 1).fillPoints(quad(-0.06, -0.04, 1.06, 1.04), true);
    g.fillStyle(0x3d6ab0, 1).fillPoints(quad(0, 0, 1, 1), true);
    // baldosas encendidas (simétricas en las dos mitades)
    const tiles: [number, number][] = [[1, 0], [2, 2], [0, 1]];
    for (const [cc, rr] of tiles) {
      for (const half of [0, 1]) {
        const u0 = half ? 1 - (cc + 1) / 4 : cc / 4;
        const v0 = half ? rr / 6 : 1 - (rr + 1) / 6;
        g.fillStyle(0x7a1200, 0.95).fillPoints(quad(u0 + 0.01, v0 + 0.01, u0 + 0.24, v0 + 0.16), true);
        g.fillStyle(0xe2380b, 0.95).fillPoints(quad(u0 + 0.04, v0 + 0.03, u0 + 0.21, v0 + 0.14), true);
        g.fillStyle(0xffa41f, 0.9).fillPoints(quad(u0 + 0.08, v0 + 0.06, u0 + 0.17, v0 + 0.11), true);
      }
    }
    // líneas de la cancha y red
    g.lineStyle(2, 0xffffff, 0.85).strokePoints(quad(0, 0, 1, 1), true, true);
    const n0 = pt(-0.04, 0.5);
    const n1 = pt(1.04, 0.5);
    g.lineStyle(4, 0xf2f5ff, 1).lineBetween(n0.x, n0.y, n1.x, n1.y);
    // charco
    const p = pt(0.72, 0.78);
    g.fillStyle(0xe2380b, 0.9).fillEllipse(p.x, p.y, 54, 20);
    g.fillStyle(0xffa41f, 0.9).fillEllipse(p.x, p.y, 30, 10);
    const glow = this.add.graphics({ x: cx, y: cy }).setBlendMode(Phaser.BlendModes.ADD);
    glow.fillStyle(col, 0.18).fillEllipse(0, 0, w * 0.9, h * 0.9);
    this.tweens.add({ targets: glow, alpha: { from: 0.5, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return [glow, g];
  }
}
