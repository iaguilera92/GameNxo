import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
function edit(file, pairs) {
  const p = root + file;
  let s = readFileSync(p, 'utf8');
  const crlf = s.includes('\r\n');
  s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} coincidencias de\n${a.slice(0, 160)}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
  console.log('ok', file);
}
edit('scenes/EventosScene.ts', [
  [`import { backButton, stadiumBg } from '../ui/ui';`, `import { backButton, stadiumBg } from '../ui/ui';
import { AMBIENTES, queueAmbiente } from '../view/CourtView';`],
  [`    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
  }`, `    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    // la imagen de cada mapa (la misma del partido: ya queda cargada para jugar)
    for (const m of EVENTOS.maps) queueAmbiente(this.load, m.ambiente);
  }`],
  [`    let y = 176;
    for (const m of EVENTOS.maps) y = this.mapCard(m, W, y) + 20;
    // próximos mapas
    const soon = this.add.text(W / 2, Math.min(H - 60, y + 30), 'MÁS MAPAS PRÓXIMAMENTE', { fontFamily: FONT, fontSize: '18px', color: '#7f93bf' }).setOrigin(0.5).setLetterSpacing(2);
    soon.setAlpha(0.8);
  }`, `    // (08-12-2026, usuario) dos cards: CANCHA EXTREMA (se juega) y COOPERATIVO (próximamente)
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
  }`],
  [`    const w = Math.min(620, W - 40);
    const h = 430;
    const c = this.add.container(W / 2, top);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2 + 3, 6, w, h, 24);
    g.fillStyle(NAVY, 0.94).fillRoundedRect(-w / 2, 0, w, h, 24);
    g.lineStyle(3, m.color, 1).strokeRoundedRect(-w / 2, 0, w, h, 24);
    g.lineStyle(1.5, GOLD, 0.4).strokeRoundedRect(-w / 2 + 7, 7, w - 14, h - 14, 18);
    c.add(g);
    // vista de la cancha con lava (dibujo)
    c.add(this.lavaPreview(0, 116, w - 60, 170, m.color));`, `    const w = Math.min(620, W - 40);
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
    c.add(edge);`],
]);
