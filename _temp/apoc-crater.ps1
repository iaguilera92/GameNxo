. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  $s = Sub $s " *   apocalipsis-crater     1536 × 1024, cráter y grietas en perspectiva" " *   apocalipsis-crater     1536 × 1024, la MEDIA CANCHA destruida con sus líneas (13-12-2026, v2): línea del fondo en y ≈ 230 (x 282-1220) y
 *                          línea de la red en y ≈ 795 (x 105-1407); se escala para que esas líneas caigan sobre las de la mitad de la víctima"
  $s = Sub $s "  craterFadeMs: 2000," "  craterFadeMs: 2000,
  /** cráter v2: sus líneas en la imagen (px): fondo (arriba) y red (abajo), y el centro */
  craterTopY: 230,
  craterBotY: 795,
  craterBotW: 1302,
  craterCx: 756,"
  $s = Sub $s "  /** la mitad de la víctima en pantalla: y de arriba y de abajo y su ancho abajo (para el cráter) */
  half: { top: number; bottom: number; bottomW: number };" "  /** la mitad de la víctima en pantalla: y de su línea de arriba y de abajo, ancho de la de abajo y centro (para el cráter) */
  half: { top: number; bottom: number; bottomW: number; cx: number };"
  $s = Sub $s "    const cx = this.tg.land.x;
    const cy = (h.top + h.bottom) / 2;
    const w = h.bottomW * 1.12;
    const hh = (h.bottom - h.top) * 1.2;
    if (s.textures.exists(APOC_TEX.crater)) {
      // el dibujo ya viene en perspectiva (más angosto arriba)
      const base = s.add.image(cx, cy, APOC_TEX.crater).setDisplaySize(w, hh).setDepth(D + 1.5).setAlpha(0);
      const glow = s.add.image(cx, cy, APOC_TEX.crater).setDisplaySize(w, hh).setDepth(D + 1.6).setBlendMode(ADD).setAlpha(0);" "    const cx = h.cx;
    const cy = (h.top + h.bottom) / 2;
    const w = h.bottomW * 1.12;
    const hh = (h.bottom - h.top) * 1.2;
    if (s.textures.exists(APOC_TEX.crater)) {
      // (13-12-2026, usuario) del porte de la MEDIA CANCHA de la víctima: las líneas del dibujo (ya en perspectiva, más angosto arriba) sobre
      // las de la cancha: la de arriba en su fondo (o la red) y la de abajo en la red (o su fondo)
      const sx = h.bottomW / APOC.craterBotW;
      const sy = (h.bottom - h.top) / (APOC.craterBotY - APOC.craterTopY);
      const ox = APOC.craterCx / 1536;
      const oy = APOC.craterTopY / 1024;
      const base = s.add.image(cx, h.top, APOC_TEX.crater).setOrigin(ox, oy).setScale(sx, sy).setDepth(D + 1.5).setAlpha(0);
      const glow = s.add.image(cx, h.top, APOC_TEX.crater).setOrigin(ox, oy).setScale(sx, sy).setDepth(D + 1.6).setBlendMode(ADD).setAlpha(0);"
  $s }
Ed 'src\scenes\MatchScene.ts' { param($s) Sub $s "        half: { top: far.sy, bottom: near.sy, bottomW: nearW }," "        half: { top: far.sy, bottom: near.sy, bottomW: nearW, cx: near.sx }," }
Ed 'src\fx\powerDemo.ts' { param($s) Sub $s "        half: { top: far.sy, bottom: near.sy, bottomW: nearW }," "        half: { top: far.sy, bottom: near.sy, bottomW: nearW, cx: near.sx }," }
"ok"
