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

edit('scenes/MatchEndScene.ts', [
  [`import type { RankId } from '../domain/ranks';`, `import type { RankId } from '../domain/ranks';
import type { EventoMapId } from '../domain/eventosConfig';
import type { EventosSummary } from '../logic/eventos/EventosRun';`],
  [`  missions?: MissionId[];
}`, `  missions?: MissionId[];
  /**
   * (08-12-2026, usuario) partido de EVENTOS (botón TORNEO): sin monedas, monedas 2v2, liga, rachas, ruleta, misiones ni maestría. En vez de las
   * recompensas, el RESUMEN (retos, errores, qué practicar). CONTINUAR vuelve a la lista de mapas y OTRA VEZ repite el mismo mapa.
   */
  eventos?: { map: EventoMapId; summary: EventosSummary; ambiente: string };
}`],
  [`/** alto de los 3 cuadros de recompensa (monedas · EXP · ruleta) */
const CARD_H = 196;`, `/** alto de los 3 cuadros de recompensa (monedas · EXP · ruleta) */
const CARD_H = 196;
/** (08-12-2026) EVENTOS: alto del resumen (retos en 2 columnas, errores y qué practicar), en lugar de los cuadros de recompensa */
const EV_ROW = 25;
const evSummaryH = (s: EventosSummary) => 44 + Math.ceil(s.retos.length / 2) * EV_ROW + 12 + 62 + 34 + s.tips.length * 26 + 8;`],
  [`    if (!wstore._playedId) {`, `    if (!wstore._playedId && !d.eventos) {`],
  [`    if (win && !d.surrendered && !wstore._matchId) {`, `    if (win && !d.surrendered && !wstore._matchId && !d.eventos) {`],
  [`    const panelH = 108 + 16 + CARD_H + 22 +`, `    const panelH = 108 + 16 + (d.eventos ? evSummaryH(d.eventos.summary) : CARD_H) + 22 +`],
  [`    // --- recompensas (se aplican UNA vez por partida; las reglas de siempre)`, `    // (08-12-2026, usuario) EVENTOS: no hay recompensas; el resumen del partido
    if (d.eventos) {
      this.eventosSummary(c, w, sepY + 16, d.eventos.summary);
      c.setAlpha(0).setY(top + 60);
      this.tweens.add({ targets: c, alpha: 1, y: top, duration: 460, delay: 350, ease: 'Cubic.easeOut' });
      return;
    }
    // --- recompensas (se aplican UNA vez por partida; las reglas de siempre)`],
  [`  // ---------------------------------------------------------------- panel de resultado (marcador + XP + ranking)`, `  /** (08-12-2026, usuario) EVENTOS: retos cumplidos, errores frecuentes y qué practicar. */
  private eventosSummary(c: Phaser.GameObjects.Container, w: number, y0: number, s: EventosSummary) {
    const done = s.retos.filter((r) => r.done).length;
    const title = (y: number, t: string) => c.add(this.add.text(0, y, t, { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5).setLetterSpacing(1));
    title(y0 + 14, \`RETOS \${done}/\${s.retos.length}\`);
    const colW = (w - 48) / 2;
    const gy = y0 + 44;
    s.retos.forEach((r, i) => {
      const x = -w / 2 + 24 + (i % 2) * colW;
      const y = gy + Math.floor(i / 2) * EV_ROW + EV_ROW / 2;
      const m = this.add.graphics({ x: x + 10, y });
      if (r.done) m.fillStyle(0x3ccf5a, 1).fillCircle(0, 0, 9).lineStyle(3, 0xffffff, 1).beginPath().moveTo(-4, 0).lineTo(-1, 3).lineTo(5, -4).strokePath();
      else m.lineStyle(2, 0x5a6c96, 1).strokeCircle(0, 0, 8);
      const t = this.add.text(x + 26, y, r.name, { fontFamily: FONT, fontSize: '16px', color: r.done ? '#ffffff' : '#8293bb' }).setOrigin(0, 0.5);
      fitText(t, colW - 32);
      c.add([m, t]);
    });
    // errores frecuentes
    const sy = gy + Math.ceil(s.retos.length / 2) * EV_ROW + 12;
    const boxes: [string, number, string][] = [['LAVA PISADA', s.lavaSteps, '#ff8a3d'], ['PELOTAS PERDIDAS', s.ballsLost, '#ff9aa3'], ['ERRORES', s.ownErrors + s.doubleFaults, '#ffd23f']];
    const bw = (w - 48 - 16) / 3;
    boxes.forEach(([label, n, col], i) => {
      const x = -w / 2 + 24 + i * (bw + 8);
      const g = this.add.graphics();
      g.fillStyle(0x0a1638, 0.9).fillRoundedRect(x, sy, bw, 54, 12);
      g.lineStyle(1.5, 0x2c4a8a, 1).strokeRoundedRect(x, sy, bw, 54, 12);
      const v = this.add.text(x + bw / 2, sy + 20, String(n), { fontFamily: FONT, fontSize: '24px', color: col }).setOrigin(0.5);
      const l = this.add.text(x + bw / 2, sy + 42, label, { fontFamily: FONT, fontSize: '12px', color: '#c9d6f2' }).setOrigin(0.5).setLetterSpacing(1);
      fitText(l, bw - 10);
      c.add([g, v, l]);
    });
    // qué practicar
    const ty = sy + 62;
    title(ty + 14, 'QUÉ PRACTICAR');
    s.tips.forEach((tip, i) => {
      const t = this.add.text(0, ty + 40 + i * 26, \`• \${tip}\`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
      fitText(t, w - 40);
      c.add(t);
    });
    if (!s.tips.length) c.add(this.add.text(0, ty + 40, '¡Lo hiciste todo!', { fontFamily: FONT, fontSize: '18px', color: '#9dffb0' }).setOrigin(0.5));
  }

  // ---------------------------------------------------------------- panel de resultado (marcador + XP + ranking)`],
  [`        this.scene.start('Menu');
      };`, `        this.scene.start(d.eventos ? 'Eventos' : 'Menu'); // (08-12-2026) EVENTOS: de vuelta a la lista de mapas
      };`],
  [`    const again = arcadeButton(this, x1, y, bw, bh, d.ranked ? 'OTRA DE LIGA' : d.lan ? 'OTRA PARTIDA' : 'REVANCHA', () => leave((source) => {
      resetMatchEnd(source.scene.get(matchKey));`, `    const again = arcadeButton(this, x1, y, bw, bh, d.ranked ? 'OTRA DE LIGA' : d.lan ? 'OTRA PARTIDA' : d.eventos ? 'OTRA VEZ' : 'REVANCHA', () => leave((source) => {
      resetMatchEnd(source.scene.get(matchKey));
      if (d.eventos) {
        // (08-12-2026) EVENTOS: el mismo mapa otra vez, contra el mismo rival
        source.scene.start(matchKey, { botName: d.botName, rivalLevel: d.rivalLevel, rivalSkin: d.rivalSkin, eventos: d.eventos.map, ambiente: d.eventos.ambiente });
        return;
      }`],
]);
