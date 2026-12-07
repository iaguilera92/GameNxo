import fs from 'node:fs';
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
const apply = (f, edits) => {
  const F = R + f;
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${f} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};

// ---------------------------------------------------------------- TIENDA: regalo ya reclamado
apply('scenes/ShopScene.ts', [
  [
    "    let ic: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;\n    if (this.textures.exists('daily-gift-art'))",
    "    let ic: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;\n    // (07-12-2026, usuario) ya reclamado: sin el regalo; en el medio RECLAMADO con reloj y \"Próximo en …\"\n    if (!st.available) ic = this.add.graphics().setVisible(false);\n    else if (this.textures.exists('daily-gift-art'))",
  ],
  [
    "      const left = this.add.text(cx, y + 30, '', { fontFamily: FONT, fontSize: '20px', color: '#9fb2da' }).setOrigin(0.5);\n      c.add(left);\n",
    "      const cy = y + h / 2;\n      const done = this.add.text(cx + 22, cy - 16, 'RECLAMADO', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(2);\n      // reloj a la izquierda del texto\n      const clock = this.add.graphics({ x: done.x - done.width / 2 - 26, y: cy - 16 });\n      clock.fillStyle(0x0a3a18, 1).fillCircle(0, 2, 19);\n      clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 18);\n      clock.fillStyle(0x2fae4f, 1).fillCircle(0, 0, 14);\n      clock.lineStyle(3.5, 0xffffff, 1).lineBetween(0, 0, 0, -9).lineBetween(0, 0, 7, 3);\n      clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 2.5);\n      const left = this.add.text(cx, cy + 30, '', { fontFamily: FONT, fontSize: '22px', color: '#e8ffe9', stroke: '#0a3a18', strokeThickness: 5 }).setOrigin(0.5);\n      c.add([clock, done, left]);\n",
  ],
  [
    "        if (left.active) left.setText('Recogido · el próximo en ' + hh + ' h ' + mm + ' min');",
    "        if (left.active) left.setText(hh > 0 ? `Próximo en ${hh} h` : `Próximo en ${mm} min`);",
  ],
]);

// ---------------------------------------------------------------- MENÚ: card del cofre y su ventana
apply('ui/ChestButton.ts', [
  [
    "  const tag = scene.add.graphics();\n  const tagText = scene.add.text(0, -h / 2 - 2,",
    "  const tag = scene.add.graphics();\n  // (07-12-2026, usuario) centrada como la de RIESGO: la forma inclinada de la card la hacía verse a la izquierda con 0 (+8)\n  const TAG_X = 8;\n  const tagText = scene.add.text(TAG_X, -h / 2 - 2,",
  ],
  [
    "    tag.fillStyle(NAVY, 1).fillRoundedRect(-tw / 2, -h / 2 - 17, tw, 30, 15);\n    tag.lineStyle(2, st.kind === 'ready' ? 0xffe680 : GOLD, 1).strokeRoundedRect(-tw / 2, -h / 2 - 17, tw, 30, 15);",
    "    tag.fillStyle(NAVY, 1).fillRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);\n    tag.lineStyle(2, st.kind === 'ready' ? 0xffe680 : GOLD, 1).strokeRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);",
  ],
  [
    "  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paint });\n  c.once(Phaser.GameObjects.Events.DESTROY, () => tick.remove());\n",
    "  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paint });\n  // (07-12-2026, usuario) el cofre se mueve de vez en cuando (sacudida corta) mientras espera\n  const wiggle = iconImg ? scene.time.addEvent({ delay: 3200, loop: true, callback: () => {\n    if (!iconImg.active || !contents.visible || pulse) return;\n    scene.tweens.add({ targets: iconImg, angle: { from: -9, to: 9 }, duration: 70, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => iconImg.setAngle(0) });\n  } }) : null;\n  c.once(Phaser.GameObjects.Events.DESTROY, () => {\n    tick.remove();\n    wiggle?.remove();\n  });\n",
  ],
  // ventana ABRIR YA: fondo con degradado de la rareza, sin borde, X sin círculo, cofre que se mueve
  [
    "  const panel = scene.add.graphics();\n  panel.fillStyle(col, 0.28).fillRoundedRect(left, 7, width, height, 28);\n  panel.fillStyle(0x0b1733, 1).fillRoundedRect(left, 0, width, height, 28);\n  panel.lineStyle(3, col, 0.85).strokeRoundedRect(left, 0, width, height, 28);\n  panel.fillStyle(col, 0.42).fillRoundedRect(-73, 0, 146, 4, 2);\n  panel.fillStyle(0x071124, 1).fillRoundedRect(-180, 225, 360, 96, 18);\n  panel.lineStyle(1.5, col, 0.45).strokeRoundedRect(-180, 225, 360, 96, 18);\n",
    "  // (07-12-2026, usuario) sin borde: fondo con DEGRADADO del color de la rareza (claro arriba, profundo abajo), brillo arriba y rayos detrás del cofre\n  const panel = scene.add.image(0, height / 2, chestPanelTex(scene, level, width, height));\n  const box = scene.add.graphics();\n  box.fillStyle(0x000000, 0.28).fillRoundedRect(-180, 225, 360, 96, 18);\n  box.fillStyle(0xffffff, 0.06).fillRoundedRect(-180, 225, 360, 40, { tl: 18, tr: 18, bl: 0, br: 0 });\n",
  ],
  [
    "  const halo = scene.add.graphics({ x: 0, y: 146 });\n  halo.fillStyle(col, 0.12).fillCircle(0, 0, 71);\n  halo.lineStyle(2, col, 0.2).strokeCircle(0, 0, 71);\n  halo.lineStyle(1, col, 0.15).strokeCircle(0, 0, 79);\n  const icon = chestImage(scene, 0, 146, 166, level);\n",
    "  const halo = scene.add.graphics({ x: 0, y: 146 }).setBlendMode(Phaser.BlendModes.ADD);\n  drawFadingRays(halo, 12, 190, 0xffffff, 0.16, 0.05);\n  halo.fillStyle(0xffffff, 0.14).fillCircle(0, 0, 76);\n  halo.fillStyle(col, 0.22).fillCircle(0, 0, 58);\n  scene.tweens.add({ targets: halo, angle: 360, duration: 14000, repeat: -1 });\n  const shadow = scene.add.ellipse(0, 222, 150, 26, 0x000000, 0.3);\n  const icon = chestImage(scene, 0, 146, 166, level);\n  // flota despacio y, de vez en cuando, se sacude (como si quisiera abrirse)\n  scene.tweens.add({ targets: icon, y: 138, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });\n  const shake = scene.time.addEvent({ delay: 2600, loop: true, callback: () => {\n    if (!icon.active) return;\n    scene.tweens.add({ targets: icon, angle: { from: -8, to: 8 }, duration: 65, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => icon.setAngle(0) });\n  } });\n  const sparks: Phaser.GameObjects.Star[] = [];\n  for (let i = 0; i < 8; i++) {\n    const sz = Phaser.Math.FloatBetween(3, 6);\n    const sp = scene.add.star(Phaser.Math.Between(-200, 200), Phaser.Math.Between(70, 420), 4, sz * 0.4, sz, 0xffffff, 0.7).setBlendMode(Phaser.BlendModes.ADD);\n    sparks.push(sp);\n    scene.tweens.add({ targets: sp, y: sp.y - Phaser.Math.Between(40, 90), alpha: { from: 0.1, to: 0.8 }, angle: 180, duration: Phaser.Math.Between(1800, 3200), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500), ease: 'Sine.easeInOut' });\n  }\n",
  ],
  [
    "  const timerLabel = scene.add.text(0, 248, '', { fontFamily: FONT, fontSize: '17px', color: '#a9bbdc' })",
    "  const timerLabel = scene.add.text(0, 248, '', { fontFamily: FONT, fontSize: '17px', color: '#ffffff' })",
  ],
  [
    "  const time = scene.add.text(0, 286, '', { fontFamily: FONT, fontSize: '34px', color: '#ffffff' }).setOrigin(0.5);\n  const hint = scene.add.text(0, 345, '', { fontFamily: FONT, fontSize: '20px', color: '#d3dff4' }).setOrigin(0.5);",
    "  const time = scene.add.text(0, 286, '', { fontFamily: FONT, fontSize: '36px', color: '#ffffff', stroke: '#071124', strokeThickness: 5 }).setOrigin(0.5);\n  timerLabel.setAlpha(0.8);\n  const hint = scene.add.text(0, 345, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#071124', strokeThickness: 4 }).setOrigin(0.5);",
  ],
  [
    "  const xg = scene.add.graphics();\n  xg.fillStyle(0x132548, 1).fillCircle(0, 0, 20);\n  xg.lineStyle(1.5, col, 0.75).strokeCircle(0, 0, 20);\n  xg.lineStyle(4, 0xffffff, 1).lineBetween(-6, -6, 6, 6).lineBetween(6, -6, -6, 6);",
    "  // (07-12-2026, usuario) la X sola (sin círculo), con sombra para que se lea sobre el degradado\n  const xg = scene.add.graphics();\n  xg.lineStyle(6, 0x000000, 0.35).lineBetween(-9, -7, 9, 11).lineBetween(9, -7, -9, 11);\n  xg.lineStyle(5, 0xffffff, 1).lineBetween(-9, -9, 9, 9).lineBetween(9, -9, -9, 9);",
  ],
  [
    "  card.add([panel, block, halo, icon, title, timerLabel, time, hint, btn, x]);\n  root.add([dim, card]);\n  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paintTime });\n  root.once(Phaser.GameObjects.Events.DESTROY, () => tick.remove());",
    "  title.setStroke('#071124', 7);\n  card.add([panel, block, halo, ...sparks, shadow, icon, title, box, timerLabel, time, hint, btn, x]);\n  root.add([dim, card]);\n  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: paintTime });\n  root.once(Phaser.GameObjects.Events.DESTROY, () => {\n    tick.remove();\n    shake.remove();\n  });",
  ],
  [
    "/** Ventana con el premio del cofre recién abierto",
    `/** (07-12-2026, usuario) Fondo de la ventana del cofre: degradado vertical del color de su rareza (claro arriba, oscuro abajo), esquinas redondeadas. */
function chestPanelTex(scene: Phaser.Scene, level: 0 | 1 | 2, w: number, h: number) {
  const key = \`chest-panel-\${level}-\${w}x\${h}\`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  const c = Phaser.Display.Color.IntegerToColor(CHEST.colors[level]);
  const mix = (k: number, to: number) => \`rgb(\${Math.round(c.red + (to - c.red) * k)},\${Math.round(c.green + (to - c.green) * k)},\${Math.round(c.blue + (to - c.blue) * k)})\`;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  const lin = ctx.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, mix(0.25, 255));
  lin.addColorStop(0.35, mix(0, 0));
  lin.addColorStop(1, mix(0.78, 8));
  ctx.fillStyle = lin;
  ctx.fill();
  // brillo suave arriba al centro
  ctx.save();
  ctx.clip();
  const glow = ctx.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.3, w * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,0.28)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  tex.refresh();
  return key;
}

/** Ventana con el premio del cofre recién abierto`,
  ],
]);
console.log('ok');
