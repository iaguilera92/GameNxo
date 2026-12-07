import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/ShopScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const a0 = src.indexOf('    const back = this.add.container(0, 0);\n    c.add(back);\n    // Reverso de las tres ULTI');
const a1 = src.indexOf('  /** Recompensa de revelar una ULTI: la EXP llega al botón VOLVER');
if (a0 < 0 || a1 < 0) throw new Error('no anchor');
const body = `    const back = this.add.container(0, 0);
    c.add(back);
    // (07-12-2026, usuario) REVERSO rehecho: fondo en degradado morado con rayas diagonales y marco interior con esquinas doradas, etiqueta
    // "ULTI MISTERIOSA", emblema central (rayos que giran, orbe de energía con un ? dorado y chispas que orbitan) y "TOCA PARA REVELAR" en una píldora
    const r = 20;
    back.add(this.add.image(0, h / 2, this.ultiBackTex(w, h)).setDisplaySize(w, h));
    const sheen = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    back.add(sheen);
    const shineState = { x: -w / 2 - 58 };
    const backShape = roundedPoly(-w / 2, 0, w, h, r); // (02-12-2026, usuario) el destello no sale de la carta
    const shine = this.tweens.add({
      targets: shineState,
      x: w / 2 + 58,
      duration: 1250,
      delay: 300 + slot * 260,
      repeat: -1,
      repeatDelay: 1450,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!sheen.active) return;
        sheen.clear();
        const pts = clipConvex([
          { x: shineState.x - 22, y: h }, { x: shineState.x + 12, y: h },
          { x: shineState.x + 70, y: 0 }, { x: shineState.x + 36, y: 0 },
        ], backShape);
        if (pts.length >= 3) sheen.fillStyle(0xe8d8ff, 0.22).fillPoints(pts, true);
      },
    });
    const loops: Phaser.Tweens.Tween[] = [shine];
    // etiqueta de arriba
    const tagW = Math.min(w - 26, 150);
    const tag = this.add.graphics();
    tag.fillStyle(0x0b0620, 0.85).fillRoundedRect(-tagW / 2, 14, tagW, 26, 13);
    tag.lineStyle(1.5, 0xffd36a, 0.9).strokeRoundedRect(-tagW / 2, 14, tagW, 26, 13);
    const tagText = this.add.text(0, 27, 'ULTI MISTERIOSA', textStyle(13, '#ffe39a')).setOrigin(0.5).setLetterSpacing(1);
    if (tagText.width > tagW - 14) tagText.setScale((tagW - 14) / tagText.width);
    // emblema: rayos, orbe y ?
    const cy = h * 0.46;
    const R = Math.min(w * 0.33, h * 0.2);
    const rays = this.add.graphics({ y: cy }).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      rays.fillStyle(i % 2 ? 0xb98cff : 0xffd36a, 0.16).slice(0, 0, R * 2, ang, ang + Math.PI / 14, false).fillPath();
    }
    loops.push(this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 }));
    const orb = this.add.graphics({ y: cy });
    orb.fillStyle(0x000000, 0.35).fillCircle(2, 4, R);
    orb.fillStyle(0x2a1260, 1).fillCircle(0, 0, R);
    orb.fillStyle(0x6a3fd0, 0.85).fillCircle(0, 0, R * 0.86);
    orb.fillStyle(0x9a6cff, 0.55).fillCircle(-R * 0.14, -R * 0.18, R * 0.6);
    orb.fillStyle(0xffffff, 0.35).fillEllipse(-R * 0.32, -R * 0.45, R * 0.5, R * 0.26);
    orb.lineStyle(3, 0xffd36a, 1).strokeCircle(0, 0, R);
    orb.lineStyle(1.5, 0xfff1c2, 0.7).strokeCircle(0, 0, R * 0.86);
    const glow = this.add.circle(0, cy, R * 1.25, 0x9a6cff, 0.28).setBlendMode(Phaser.BlendModes.ADD);
    loops.push(this.tweens.add({ targets: glow, scale: { from: 0.92, to: 1.12 }, alpha: { from: 0.18, to: 0.4 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    const question = this.add.text(0, cy + 2, '?', { fontFamily: FONT, fontSize: \`\${Math.round(R * 1.35)}px\`, color: '#ffe066', stroke: '#3a1a00', strokeThickness: 8 }).setOrigin(0.5);
    question.setShadow(0, 4, '#1a0838', 0, true, true);
    loops.push(this.tweens.add({ targets: question, scale: { from: 0.92, to: 1.1 }, angle: { from: -6, to: 6 }, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    // chispas que orbitan el orbe
    const orbit = this.add.container(0, cy);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      orbit.add(this.add.star(Math.cos(ang) * R * 1.22, Math.sin(ang) * R * 0.5, 4, 2.5, 7, i ? 0xffffff : 0xffd36a, 1).setBlendMode(Phaser.BlendModes.ADD));
    }
    loops.push(this.tweens.add({ targets: orbit, angle: 360, duration: 3200, repeat: -1 }));
    // píldora de abajo
    const pillW = Math.min(w - 22, 164);
    const pillY = h * 0.79;
    const pill = this.add.container(0, pillY);
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.35).fillRoundedRect(-pillW / 2 + 2, -15, pillW, 32, 16);
    pg.fillGradientStyle(0xffd36a, 0xffd36a, 0xd38a1a, 0xd38a1a, 1).fillRoundedRect(-pillW / 2, -17, pillW, 32, 16);
    pg.fillStyle(0xffffff, 0.25).fillRoundedRect(-pillW / 2 + 5, -14, pillW - 10, 10, 5);
    const pt = this.add.text(0, -1, 'TOCA PARA REVELAR', textStyle(14, '#3a1a00')).setOrigin(0.5);
    if (pt.width > pillW - 14) pt.setScale((pillW - 14) / pt.width);
    pill.add([pg, pt]);
    loops.push(this.tweens.add({ targets: pill, scale: { from: 1, to: 1.06 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    const xpTag = this.add.text(0, pillY + 30, '+1 EXP', textStyle(14, '#8de8ff')).setOrigin(0.5);
    this.cardTweens.push(...loops);
    back.once(Phaser.GameObjects.Events.DESTROY, () => loops.forEach((t) => t.remove()));
    back.add([glow, rays, orb, orbit, question, tag, tagText, pill, xpTag]);
    const hit = this.add.zone(0, h / 2, w, h).setInteractive({ useHandCursor: true });
    back.add(hit);
    hit.on('pointerup', this.tap(() => {
      const reward = commit((s) => {
        if (s.tutorial?.includes(revealId)) return { ok: true as const, state: s, gained: 0 };
        const xp = addXp(s, 1);
        if (!xp.ok) return xp;
        return { ...markTutorialSeen(xp.state, revealId), gained: xp.xp.gained };
      });
      if (!reward.ok) return;
      hit.disableInteractive();
      this.revealUltiCard(c, back, w, h, it, showFront, reward.gained);
    }));
  }

  /**
   * (07-12-2026, usuario) DESBLOQUEO al tocar el reverso: la carta tiembla y se carga de luz (el ? crece, chispas que se juntan en el orbe),
   * luego GIRA (se cierra con un destello blanco) y abre por la cara con un estallido del color de su rareza (rayos, aro y chispas) y un rebote.
   */
  private revealUltiCard(c: Phaser.GameObjects.Container, back: Phaser.GameObjects.Container, w: number, h: number, it: ShopOffer, showFront: () => void, gained: number) {
    const col = it.rarity === 'legendaria' ? 0xffd23f : it.rarity === 'épica' ? 0xc06bff : it.rarity === 'especial' ? 0x4fb2ff : 0xd8e6ff;
    const cy = h * 0.46;
    sfx(this, 'power-up', 0.5);
    // 1) carga: temblor y chispas que van al centro
    const x0 = c.x;
    this.tweens.add({ targets: c, x: { from: x0 - 4, to: x0 + 4 }, duration: 45, yoyo: true, repeat: 4, onComplete: () => c.setX(x0) });
    const charge = this.add.circle(0, cy, 20, 0xffffff, 0.7).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
    back.add(charge);
    this.tweens.add({ targets: charge, scale: 3.2, alpha: 1, duration: 380, ease: 'Quad.easeIn' });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.FloatBetween(w * 0.35, w * 0.7);
      const sp = this.add.star(Math.cos(a) * d, cy + Math.sin(a) * d, 4, 2, 6, i % 2 ? col : 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);
      back.add(sp);
      this.tweens.add({ targets: sp, x: 0, y: cy, scale: 0.3, duration: Phaser.Math.Between(240, 380), ease: 'Quad.easeIn', onComplete: () => sp.destroy() });
    }
    // 2) giro: se cierra en blanco
    this.time.delayedCall(400, () => {
      if (!c.active) return;
      const white = this.add.graphics();
      white.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, 0, w, h, 20);
      white.setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      c.add(white);
      this.tweens.add({ targets: white, alpha: 0.9, duration: 160 });
      this.tweens.add({ targets: c, scaleX: 0, scaleY: 1.06, duration: 170, ease: 'Sine.easeIn', onComplete: () => {
        back.destroy();
        white.destroy();
        showFront();
        // 3) abre por la cara: estallido del color de la rareza
        const burst = this.add.container(0, cy);
        const rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          rays.fillStyle(i % 2 ? col : 0xffffff, 0.4).slice(0, 0, w * 0.9, a, a + Math.PI / 16, false).fillPath();
        }
        const ring = this.add.circle(0, 0, 24, 0xffffff, 0).setStrokeStyle(6, col, 1).setBlendMode(Phaser.BlendModes.ADD);
        const flash = this.add.circle(0, 0, w * 0.4, 0xffffff, 0.85).setBlendMode(Phaser.BlendModes.ADD);
        burst.add([rays, ring, flash]);
        c.add(burst);
        this.tweens.add({ targets: rays, angle: 60, alpha: 0, duration: 650, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 520, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: flash, scale: 1.6, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => this.time.delayedCall(400, () => burst.destroy()) });
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Phaser.Math.FloatBetween(w * 0.35, w * 0.85);
          const sp = this.add.star(0, cy, 4, 2.5, 8, i % 3 ? col : 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);
          c.add(sp);
          this.tweens.add({ targets: sp, x: Math.cos(a) * d, y: cy + Math.sin(a) * d, angle: 180, alpha: 0, scale: 0.4, duration: Phaser.Math.Between(420, 700), ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
        }
        sfx(this, it.rarity === 'legendaria' ? 'ulti-legendaria-1' : 'equipar', 0.7);
        if (gained) {
          sfx(this, 'exp-simple');
          this.flyUltiXp(c.x, c.y + this.body.y + h * 0.42);
        }
        this.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.easeOut', easeParams: [2.2] });
      } });
    });
  }

  /** (07-12-2026) fondo del reverso de la ULTI: degradado morado, rayas diagonales y marco interior con esquinas doradas (un canvas por tamaño). */
  private ultiBackTex(w: number, h: number) {
    const key = \`ulti-back-\${Math.round(w)}x\${Math.round(h)}\`;
    if (this.textures.exists(key)) return key;
    const W = Math.round(w);
    const H = Math.round(h);
    const tex = this.textures.createCanvas(key, W, H);
    if (!tex) return key;
    const ctx = tex.getContext();
    const r = 20;
    const round = (x: number, y: number, ww: number, hh: number, rr: number) => {
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + ww, y, x + ww, y + hh, rr);
      ctx.arcTo(x + ww, y + hh, x, y + hh, rr);
      ctx.arcTo(x, y + hh, x, y, rr);
      ctx.arcTo(x, y, x + ww, y, rr);
      ctx.closePath();
    };
    round(0, 0, W, H, r);
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, '#6a3fd0');
    g.addColorStop(0.45, '#2e1670');
    g.addColorStop(1, '#0d0628');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // rayas diagonales muy suaves
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#ffffff';
    for (let x = -H; x < W + H; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 9, 0);
      ctx.lineTo(x + 9 - H * 0.55, H);
      ctx.lineTo(x - H * 0.55, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // luz arriba al centro
    const glow = ctx.createRadialGradient(W / 2, H * 0.4, 6, W / 2, H * 0.4, W * 0.75);
    glow.addColorStop(0, 'rgba(190,150,255,0.45)');
    glow.addColorStop(1, 'rgba(190,150,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // marco interior y esquinas doradas
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,211,106,0.55)';
    round(7, 7, W - 14, H - 14, r - 6);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffd36a';
    const L = 16;
    for (const [cx, cy, sx, sy] of [[10, 10, 1, 1], [W - 10, 10, -1, 1], [10, H - 10, 1, -1], [W - 10, H - 10, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * L);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * L, cy);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(190,160,255,0.85)';
    round(1.5, 1.5, W - 3, H - 3, r);
    ctx.stroke();
    tex.refresh();
    return key;
  }

`;
src = src.slice(0, a0) + body + src.slice(a1);
if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(F, src);
console.log('ok');
