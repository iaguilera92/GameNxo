. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\ui\rarity.ts' { param($s)
  $s = Sub $s "    // franja de luz arriba (cristal)" "    // (13-12-2026, usuario) APOCALIPSIS: fondo NEGRO que arde desde abajo (rojo), vetas de magma y brasas; más que la legendaria. Estático
    if (t === 4) {
      g.fillStyle(0x070000, 0.72).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, r - 2);
      for (let i = 0; i < bands; i++) {
        const top = y + h * (0.35 + (0.65 * i) / bands);
        g.fillStyle(0xff2a14, 0.07).fillRoundedRect(x + 2, top, w - 4, y + h - 2 - top, { tl: 0, tr: 0, bl: r - 2, br: r - 2 });
      }
      g.fillStyle(0xff6a1a, 0.16).fillRoundedRect(x + 4, y + h * 0.82, w - 8, h * 0.18 - 4, { tl: 0, tr: 0, bl: r - 4, br: r - 4 });
      // vetas de magma (grietas en zigzag)
      for (const [fx0, fy0, dx, dy] of [[0.1, 0.62, 0.22, 0.3], [0.9, 0.55, -0.24, 0.34], [0.5, 0.92, 0.06, -0.3]] as const) {
        const pts: { x: number; y: number }[] = [];
        for (let k = 0; k <= 5; k++) pts.push({ x: x + w * (fx0 + (dx * k) / 5 + (k % 2 ? 0.035 : -0.02)), y: y + h * (fy0 + (dy * k) / 5) });
        for (let k = 1; k < pts.length; k++) {
          g.lineStyle(5, 0xff2a14, 0.35).lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
          g.lineStyle(2, 0xffb04a, 0.9).lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
        }
      }
      // brasas
      for (const [fx, fy, fr] of [[0.15, 0.25, 2.4], [0.84, 0.18, 2.8], [0.72, 0.72, 2.2], [0.3, 0.8, 1.8], [0.55, 0.12, 1.6]] as const) {
        g.fillStyle(0xff3a14, 0.5).fillCircle(x + w * fx, y + h * fy, fr * 2.2);
        g.fillStyle(0xffd27a, 0.95).fillCircle(x + w * fx, y + h * fy, fr);
      }
    }
    // franja de luz arriba (cristal)
"
  $s = Sub $s "    if (t === 3) strokeRoundRect(g.lineStyle(S.width + 16, S.main, 0.12), x - 4, y - 4, w + 8, h + 8, r + 4);" "    if (t >= 3) strokeRoundRect(g.lineStyle(S.width + 16, S.main, t === 4 ? 0.2 : 0.12), x - 4, y - 4, w + 8, h + 8, r + 4);
    if (t === 4) strokeRoundRect(g.lineStyle(S.width + 26, 0xff2a14, 0.08), x - 7, y - 7, w + 14, h + 14, r + 7); // APOCALIPSIS: triple halo rojo"
  $s = Sub $s "    const gr = (small ? 4 : 5.5) + (t === 3 ? 1.5 : 0);" "    const gr = (small ? 4 : 5.5) + (t >= 3 ? 1.5 : 0) + (t === 4 ? 1 : 0);"
  $s }
Ed 'src\scenes\CustomizeScene.ts' { param($s)
  $s = Sub $s "const RANK: Record<string, number> = { default: 0, especial: 1, epica: 2, legendaria: 3 };" "const RANK: Record<string, number> = { default: 0, especial: 1, epica: 2, legendaria: 3, apocalipsis: 4 };"
  $s = Sub $s "const rarityOrder = ['default', 'especial', 'epica', 'legendaria'];" "const rarityOrder = ['default', 'especial', 'epica', 'legendaria', 'apocalipsis'];"
  $s }
"ok"
