. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\scenes\ShopScene.ts' { param($s)
  $s = Sub $s "    const legend = it.rarity === 'legendaria'; // (21-11-2026, usuario) la card de una ULTI LEGENDARIA es DORADA y brillante (no morada)
    this.ultiCardBg(c, x, y, w, h, legend);
    const sx = x + w / 2;
    const deal = has ? undefined : it.discount?.percent;
    // su bola animada (y su rastro detrás, si lo trae: tulipán)
    c.add(addBallPreview(this, sx, y + (deal ? 87 : 78), power, w - 12, deal ? 96 : 112, true, def.color));" "    const apoc = it.rarity === 'apocalipsis'; // (13-12-2026, usuario) APOCALIPSIS: card ROJA y NEGRA, más que la legendaria
    const legend = it.rarity === 'legendaria' || apoc; // (21-11-2026, usuario) la card de una ULTI LEGENDARIA es DORADA y brillante (no morada)
    this.ultiCardBg(c, x, y, w, h, apoc ? 'apoc' : legend);
    const sx = x + w / 2;
    const deal = has ? undefined : it.discount?.percent;
    // su bola animada (y su rastro detrás, si lo trae: tulipán). APOCALIPSIS: el meteorito (su roca y su fuego) que late
    if (apoc && this.textures.exists(APOC_TEX.roca)) {
      const fire = this.textures.exists(APOC_TEX.fuego) ? this.add.sprite(sx, y + 92, APOC_TEX.fuego, 0) : null;
      const rock = this.add.image(sx, y + 92, APOC_TEX.roca);
      const k = 118 / 990; // la roca mide ~990 px de ancho en su hoja
      rock.setScale(k);
      if (fire) {
        fire.setScale(k * 2).setOrigin(0.5, 0.62); // la hoja del fuego es de 512 × 768: el aro rodea la roca
        if (!this.anims.exists(APOC_TEX.fuegoAnim)) this.anims.create({ key: APOC_TEX.fuegoAnim, frames: this.anims.generateFrameNumbers(APOC_TEX.fuego, { start: 0, end: 3 }), frameRate: 10, repeat: -1 });
        fire.play(APOC_TEX.fuegoAnim);
        c.add(fire);
      }
      rock.setOrigin(0.5, 0.75);
      c.add(rock);
      this.cardTweens.push(this.tweens.add({ targets: rock, angle: 360, duration: 24000, repeat: -1 }));
    } else c.add(addBallPreview(this, sx, y + (deal ? 87 : 78), power, w - 12, deal ? 96 : 112, true, def.color));
    // APOCALIPSIS solo se vende un día por semana: se avisa en la card
    if (apoc && !has) {
      const tag = this.add.text(sx, y + 14, 'SOLO HOY', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#3a0000', strokeThickness: 4, backgroundColor: '#c8100a', padding: { x: 8, y: 2 } }).setOrigin(0.5, 0).setLetterSpacing(2);
      c.add(tag);
    }"
  $s = Sub $s "color: legend ? '#fff3cf' : '#e2d3ff', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0);
    c.add(desc);" "color: apoc ? '#ffd2c2' : legend ? '#fff3cf' : '#e2d3ff', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0);
    c.add(desc);"
  $s = Sub $s "    const canView = has || it.rarity !== 'legendaria' || LEGEND_VIEWABLE.has(it.id);
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), has, it.rarity === 'legendaria'));" "    // (13-12-2026) APOCALIPSIS no tiene demostración: botón de compra (dorado, como lo legendario)
    const canView = !apoc && (has || it.rarity !== 'legendaria' || LEGEND_VIEWABLE.has(it.id));
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), has, it.rarity === 'legendaria'));"
  $s = Sub $s "  private ultiCardBg(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, legend = false) {
    const r = 20;
    const cw = Math.round(w);
    const key = ``shop-ulti-bg-`${legend ? 'g' : 'p'}-`${cw}x`${h}``;" "  private ultiCardBg(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, look: boolean | 'apoc' = false) {
    // (13-12-2026, usuario) 'apoc' = APOCALIPSIS: negro con fuego rojo desde abajo, aro rojo y destellos rojos (se trata como legendaria en lo demás)
    const apoc = look === 'apoc';
    const legend = !!look;
    const r = 20;
    const cw = Math.round(w);
    const key = ``shop-ulti-bg-`${apoc ? 'a' : legend ? 'g' : 'p'}-`${cw}x`${h}``;"
  $s = Sub $s "        lin.addColorStop(0, legend ? '#ffe27a' : ULTI_TOP);
        lin.addColorStop(0.5, legend ? '#d99400' : ULTI_MID);
        lin.addColorStop(1, legend ? '#6a3d00' : ULTI_BOT);" "        lin.addColorStop(0, apoc ? '#2a0000' : legend ? '#ffe27a' : ULTI_TOP);
        lin.addColorStop(0.5, apoc ? '#0a0000' : legend ? '#d99400' : ULTI_MID);
        lin.addColorStop(1, apoc ? '#b8140a' : legend ? '#6a3d00' : ULTI_BOT);"
  $s = Sub $s "        rad.addColorStop(0, legend ? 'rgba(255,244,196,0.7)' : 'rgba(214,170,255,0.55)');
        rad.addColorStop(1, legend ? 'rgba(255,244,196,0)' : 'rgba(214,170,255,0)');" "        rad.addColorStop(0, apoc ? 'rgba(255,70,20,0.55)' : legend ? 'rgba(255,244,196,0.7)' : 'rgba(214,170,255,0.55)');
        rad.addColorStop(1, apoc ? 'rgba(255,70,20,0)' : legend ? 'rgba(255,244,196,0)' : 'rgba(214,170,255,0)');"
  $s = Sub $s "    if (legend) c.add(this.add.graphics().lineStyle(3, 0xffe27a, 1).strokeRoundedRect(x, y, w, h, r));" "    if (apoc) c.add(this.add.graphics().lineStyle(8, 0xff2a14, 0.25).strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, r + 3).lineStyle(3.5, 0xff3a1a, 1).strokeRoundedRect(x, y, w, h, r).lineStyle(1.5, 0x000000, 1).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, r - 4));
    else if (legend) c.add(this.add.graphics().lineStyle(3, 0xffe27a, 1).strokeRoundedRect(x, y, w, h, r));"
  $s = Sub $s "        if (pts.length >= 3) shine.fillStyle(0xffffff, legend ? 0.42 : 0.2).fillPoints(pts, true);" "        if (pts.length >= 3) shine.fillStyle(apoc ? 0xff6a3a : 0xffffff, legend ? 0.42 : 0.2).fillPoints(pts, true);"
  $s = Sub $s "legend ? 2 : 1.5, legend ? 8 : 6, legend ? 0xfff3b0 : 0xf3e6ff, 1)" "legend ? 2 : 1.5, legend ? 8 : 6, apoc ? 0xff7a3a : legend ? 0xfff3b0 : 0xf3e6ff, 1)"
  $s }
"ok"
