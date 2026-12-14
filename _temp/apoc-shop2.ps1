. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\domain\shopRotation.ts' { param($s)
  $s = Sub $s "    // (13-12-2026, usuario) su día de la semana, la ULTI APOCALIPSIS ocupa el primer espacio de las ULTIS (si no la tienes)
    const apoc = apocalipsisOffer(now, s);
    if (apoc) return [apoc, ...rotatingOffers(kind, now, s, show - 1)];" "    // (13-12-2026, usuario) su día de la semana, la ULTI APOCALIPSIS se vende ADEMÁS de las que rotan (la Tienda la muestra en su
    // tarjeta propia, que se ve todos los días; solo ese día se puede comprar)
    const apoc = apocalipsisOffer(now, s);
    if (apoc) return [...rotatingOffers(kind, now, s, show), apoc];"
  $s = Sub $s "/** El ítem APOCALIPSIS a la venta hoy:" "/** Días que faltan para el próximo día APOCALIPSIS (0 = hoy). */
export function apocalipsisInDays(now: number): number {
  for (let d = 0; d < 14; d++) if (isApocalipsisDay(now + d * 86400_000)) return d;
  return 7;
}
/** El ítem APOCALIPSIS a la venta hoy:"
  $s }
Ed 'src\scenes\ShopScene.ts' { param($s)
  $s = Sub $s "import { APOC_TEX, queueApocalipsisArt } from '../fx/apocalipsisCine';" "import { addMeteorPreview, queueApocalipsisArt } from '../fx/apocalipsisCine';"
  $s = Sub $s "    const powers = shopOffers('inferno', now, this.offerView());
    const pc = cols3(powers.length);
    powers.forEach((it, i) => {
      this.powerCard(pc.x(i), y, pc.w, ch, it, i);
      this.reg(y, ch);
    });
    y += ch + 52;" "    // (13-12-2026, usuario) la ULTI APOCALIPSIS no entra en la fila: va en su tarjeta ancha de abajo, que se ve todos los días
    const allPowers = shopOffers('inferno', now, this.offerView());
    const powers = allPowers.filter((it) => it.rarity !== 'apocalipsis');
    const pc = cols3(powers.length);
    powers.forEach((it, i) => {
      this.powerCard(pc.x(i), y, pc.w, ch, it, i);
      this.reg(y, ch);
    });
    y += ch + 22;
    const apocH = 210;
    if (this.apocalipsisCard(30, y, W - 60, apocH, allPowers.find((it) => it.rarity === 'apocalipsis'), now)) {
      this.reg(y, apocH);
      y += apocH;
    }
    y += 30;"
  # tarjeta ancha (antes de powerCardFront)
  $s = Sub $s "  /** Cara de la ULTI con su bola animada, descripción y acceso a la vista previa o la compra. */" "  /**
   * (13-12-2026, usuario) Tarjeta ANCHA de la ULTI APOCALIPSIS: se ve TODOS los días (roja y negra, el meteorito a la izquierda). Su día de
   * la semana (shopRotation.isApocalipsisDay) dice SOLO HOY y se compra; los demás, cuántos días faltan. Ya comprada: COMPRADO.
   * `offer` = la oferta de hoy (solo su día). false si no hay ítem APOCALIPSIS a la venta.
   */
  private apocalipsisCard(x: number, y: number, w: number, h: number, offer: ShopOffer | undefined, now: number): boolean {
    const item = offer ?? SHOP_ITEMS.find((i) => i.kind === 'inferno' && i.available && i.rarity === 'apocalipsis');
    if (!item) return false;
    const s = getPlayer();
    const has = owns(s, item.id);
    const power = item.id.split(':')[1] as InfernoPower;
    const def = infernoPowerDef(power);
    const c = this.add.container(0, 0);
    this.body.add(c);
    this.ultiCardBg(c, x, y, w, h, 'apoc');
    const mx = x + 112;
    const meteor = addMeteorPreview(this, mx, y + h * 0.56, 150);
    c.add(meteor ?? addBallPreview(this, mx, y + h / 2, power, 150, 150, true, def.color));
    const tx = x + 220;
    const tw = w - 220 - 18;
    c.add(this.add.text(tx, y + 22, RARITY_LABEL.apocalipsis, { fontFamily: FONT, fontSize: '15px', color: '#ff6a4a', stroke: '#1a0000', strokeThickness: 4 }).setLetterSpacing(4));
    const name = this.add.text(tx, y + 44, def.name, { fontFamily: FONT, fontSize: '34px', color: def.css, stroke: '#1a0000', strokeThickness: 6 }).setLetterSpacing(2);
    fitText(name, tw);
    c.add(name);
    c.add(this.add.text(tx, y + 88, def.desc, { fontFamily: FONT, fontSize: '14px', color: '#ffd2c2', wordWrap: { width: tw } }));
    const today = !!offer;
    const by = y + h - 40;
    const bw = Math.min(tw, 250);
    const bx = tx + bw / 2;
    if (has) {
      this.ownedBorder(c, x, y, w, h);
      c.add(this.pill(bx, by, bw, 'COMPRADO', 0x3a0a06, '#ffd2c2'));
    } else if (today) {
      c.add(this.add.text(x + w - 16, y + 14, 'SOLO HOY', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#3a0000', strokeThickness: 4, backgroundColor: '#c8100a', padding: { x: 10, y: 3 } }).setOrigin(1, 0).setLetterSpacing(2));
      c.add(this.buyButton(bx, by, bw, offer!, s.level < offer!.minLevel));
    } else {
      const d = apocalipsisInDays(now);
      c.add(this.pill(bx, by, bw, d <= 1 ? 'LLEGA MAÑANA' : ``LLEGA EN `${d} DÍAS``, 0x3a0a06, '#ffb08a'));
    }
    return true;
  }

  /** Cara de la ULTI con su bola animada, descripción y acceso a la vista previa o la compra. */"
  # la card de la fila ya no lleva APOCALIPSIS: su dibujo de meteorito pasa a addMeteorPreview
  $s = Sub $s "    if (apoc && this.textures.exists(APOC_TEX.roca)) {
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
    } else c.add(addBallPreview(this, sx, y + (deal ? 87 : 78), power, w - 12, deal ? 96 : 112, true, def.color));" "    const meteor = apoc ? addMeteorPreview(this, sx, y + 92, 118) : null;
    c.add(meteor ?? addBallPreview(this, sx, y + (deal ? 87 : 78), power, w - 12, deal ? 96 : 112, true, def.color));"
  $s }
Ed 'src\scenes\CustomizeScene.ts' { param($s)
  $s = Sub $s "    queueInfernoArt(this.load); // bolas de los poderes del INFERNO (vista previa del selector)" "    queueInfernoArt(this.load); // bolas de los poderes del INFERNO (vista previa del selector)
    queueApocalipsisArt(this.load, true); // (13-12-2026) el meteorito de la ULTI APOCALIPSIS (su icono)"
  $s = Sub $s "    return addBallPreview(this, x, y, power, size, size, animate, infernoPowerDef(power).color);
  }" "    // (13-12-2026, usuario) APOCALIPSIS: su meteorito (roca y fuego), no la bola de fuego
    if (power === 'apocalipsis') {
      const m = addMeteorPreview(this, x, y + size * 0.06, size * 0.78, animate);
      if (m) return m;
    }
    return addBallPreview(this, x, y, power, size, size, animate, infernoPowerDef(power).color);
  }"
  $s }
"ok"
