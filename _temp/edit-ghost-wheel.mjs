import fs from 'node:fs';
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
const apply = (f, edits) => {
  const F = R + f;
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    if (a instanceof RegExp) {
      const n = (src.match(a) ?? []).length;
      if (!n) throw new Error(`${f} regex 0: ${a}`);
      src = src.replace(a, b);
      console.log(f, 'regex', n);
      continue;
    }
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${f} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};

// ---------------------------------------------------------------- sombras de la ULTI sin preFX en el 2v2
apply('fx/InfernoFx.ts', [
  [
    '  setLook(tint: number, ramp?: [number, number]) {\n    for (const o of this.imgs) {\n      if (o.preFX?.list.length) {\n        o.preFX.clear();\n        o.resetPipeline();\n      }\n      if (ramp && o.preFX) {',
    "  /**\n   * (07-12-2026, usuario: \"en el 2v2 las sombras se desarman y salen cuadros\") `noFx`: sin el ColorMatrix (preFX) de WebGL, que en el teléfono con\n   * los 4 personajes dibujaba cuadros en vez de las siluetas. Se usa el relleno de color en degradado (claro arriba, oscuro abajo) del mismo tono.\n   */\n  setLook(tint: number, ramp?: [number, number], noFx = false) {\n    for (const o of this.imgs) {\n      if (o.preFX?.list.length) {\n        o.preFX.clear();\n        o.resetPipeline();\n      }\n      if (ramp && noFx) {\n        o.setTintFill(ramp[1], ramp[1], ramp[0], ramp[0]);\n      } else if (ramp && o.preFX) {\n        o.clearTint();",
  ],
  [
    '      } else o.setTint(tint);\n    }\n  }',
    '      } else {\n        o.clearTint();\n        o.setTint(tint);\n      }\n    }\n  }',
  ],
]);
apply('scenes/MatchScene.ts', [
  [/this\.ghosts\.setLook\(INFERNO_LOOK\[([a-z]+)\]\.ghostTint, INFERNO_LOOK\[\1\]\.ghostRamp\)/g, 'this.ghosts.setLook(INFERNO_LOOK[$1].ghostTint, INFERNO_LOOK[$1].ghostRamp, this.doubles)'],
]);

// ---------------------------------------------------------------- RULETA: puntos de potencia más vistosos
apply('scenes/WheelScene.ts', [
  [
    "    const y = this.cy + this.outerR + (this.tutorialWheel ? 112 : 62);\n    for (let i = 0; i < MAX_TAPS; i++) {\n      const pip = this.add.circle(this.cx + (i - (MAX_TAPS - 1) / 2) * 52, y, 15, GOLD, 0.22).setStrokeStyle(4, GOLD, 0.9);\n      this.pips.push(pip);\n    }\n",
    "    const y = this.cy + this.outerR + (this.tutorialWheel ? 112 : 62);\n    // (07-12-2026, usuario) más diseño: placa oscura redondeada detrás, cada punto como una gema (cavidad oscura con aro dorado y brillo)\n    const gap = 56;\n    const plateW = gap * MAX_TAPS + 18;\n    const plate = this.add.graphics();\n    plate.fillStyle(0x000000, 0.35).fillRoundedRect(this.cx - plateW / 2 + 3, y - 25 + 5, plateW, 50, 25);\n    plate.fillStyle(0x0a1638, 0.92).fillRoundedRect(this.cx - plateW / 2, y - 25, plateW, 50, 25);\n    plate.lineStyle(2.5, GOLD, 0.55).strokeRoundedRect(this.cx - plateW / 2, y - 25, plateW, 50, 25);\n    plate.fillStyle(0xffffff, 0.06).fillRoundedRect(this.cx - plateW / 2 + 6, y - 21, plateW - 12, 18, 9);\n    for (let i = 0; i < MAX_TAPS; i++) {\n      const x = this.cx + (i - (MAX_TAPS - 1) / 2) * gap;\n      const socket = this.add.graphics({ x, y });\n      socket.fillStyle(0x050b1c, 1).fillCircle(0, 0, 17);\n      socket.lineStyle(3, 0x7a5a12, 1).strokeCircle(0, 0, 17);\n      socket.lineStyle(1.5, GOLD, 0.8).strokeCircle(0, 0, 14.5);\n      const pip = this.add.circle(x, y, 11, GOLD, 0.12);\n      // brillo de la gema (se ve al encenderse)\n      const shine = this.add.ellipse(x - 4, y - 5, 8, 5, 0xffffff, 0).setAngle(-25);\n      pip.setData('shine', shine);\n      this.pips.push(pip);\n    }\n",
  ],
  [
    "    if (pip) {\n      pip.setFillStyle(GOLD, 1);\n      this.tweens.add({ targets: pip, scale: { from: 1.8, to: 1 }, duration: 260, ease: 'Back.easeOut' });\n    }\n",
    "    if (pip) {\n      pip.setFillStyle(GOLD, 1);\n      this.tweens.add({ targets: pip, scale: { from: 1.8, to: 1 }, duration: 260, ease: 'Back.easeOut' });\n      (pip.getData('shine') as Phaser.GameObjects.Ellipse | undefined)?.setFillStyle(0xffffff, 0.85);\n      // halo que queda latiendo alrededor de la gema encendida\n      const halo = this.add.circle(pip.x, pip.y, 20, GOLD, 0.35).setBlendMode(Phaser.BlendModes.ADD);\n      this.tweens.add({ targets: halo, scale: { from: 0.9, to: 1.25 }, alpha: { from: 0.45, to: 0.15 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });\n      const sp = this.add.star(pip.x, pip.y, 4, 3, 16, 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);\n      this.tweens.add({ targets: sp, scale: { from: 0.4, to: 1.6 }, angle: 90, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });\n    }\n",
  ],
  // x2 también con premio de regalo (cosmético) o cofre: la compensación en monedas (claimAdBonus ya la da)
  [
    '    if (!textOnly && savedSpin?.claimed && !savedSpin.adBonusClaimed && rewardedAdsConfigured()) {\n      const bx = cx;\n      const by = label.y + (note ? 118 : 92);\n',
    "    // (07-12-2026, usuario) el x2 sale SIEMPRE al final del premio (ruleta normal, especial o épica), también si tocó un cosmético o el cofre:\n    // ahí no se duplica el objeto, se suman las monedas de compensación (dailyWheel.claimAdBonus)\n    if (savedSpin?.claimed && !savedSpin.adBonusClaimed && rewardedAdsConfigured()) {\n      const bx = cx;\n      const by = label.y + (note ? 118 : textOnly ? 108 : 92);\n",
  ],
  [
    "          if (!extra || extra.kind === 'item' || extra.kind === 'chest') {",
    "          if (!extra || extra.kind === 'item' || extra.kind === 'chest' || (textOnly && extra.kind !== 'coins')) {",
  ],
  [
    "          // premio doblado: el número sube de +X a +2X y el botón queda como sello \"x2\"\n          msg?.destroy();\n          this.tweens.killTweensOf(x2);\n          this.tweens.add({ targets: x2, scale: 0, alpha: 0, duration: 220, ease: 'Back.easeIn', onComplete: () => x2.destroy() });\n",
    "          // premio doblado: el número sube de +X a +2X y el botón queda como sello \"x2\"\n          msg?.destroy();\n          this.tweens.killTweensOf(x2);\n          this.tweens.add({ targets: x2, scale: 0, alpha: 0, duration: 220, ease: 'Back.easeIn', onComplete: () => x2.destroy() });\n          if (textOnly) {\n            // cosmético / cofre: se queda el objeto y aparecen las monedas extra donde estaba el botón\n            const bonusTxt = this.add.text(cx, by, `+${n(extra.amount)} MONEDAS`, { fontFamily: FONT, fontSize: '40px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 9 }).setOrigin(0.5).setScale(0).setDepth(100);\n            this.tweens.add({ targets: bonusTxt, scale: 1, delay: 120, duration: 360, ease: 'Back.easeOut' });\n            this.burst(cx, by, false);\n            wheelClaim(this);\n            return;\n          }\n",
  ],
  // con la caja de regalo cerrada, el x2 espera a que se abra
  [
    "      x2.setAlpha(0).setScale(0.6).setDepth(100);\n      this.tweens.add({ targets: x2, alpha: 1, scale: 1, delay: t0 + 1000, duration: 320, ease: 'Back.easeOut' });\n",
    "      x2.setAlpha(0).setScale(0.6).setDepth(100);\n      if (gift) {\n        x2.disableInteractive();\n        this.giftX2 = () => {\n          if (!x2.active) return;\n          x2.setInteractive({ useHandCursor: true });\n          this.tweens.add({ targets: x2, alpha: 1, scale: 1, delay: 700, duration: 320, ease: 'Back.easeOut' });\n        };\n      } else this.tweens.add({ targets: x2, alpha: 1, scale: 1, delay: t0 + 1000, duration: 320, ease: 'Back.easeOut' });\n",
  ],
  [
    "            label.setText(gift.cat).setAlpha(1);\n            this.time.delayedCall(900, release);\n",
    "            label.setText(gift.cat).setAlpha(1);\n            this.giftX2?.();\n            this.giftX2 = null;\n            this.time.delayedCall(900, release);\n",
  ],
  [
    '  /** (29-11-2026, usuario) caja de regalo cerrada esperando el toque para abrirse (onTap) */\n  private giftOpen: (() => void) | null = null;\n',
    '  /** (29-11-2026, usuario) caja de regalo cerrada esperando el toque para abrirse (onTap) */\n  private giftOpen: (() => void) | null = null;\n  /** (07-12-2026) el x2 aparece cuando se abre la caja de regalo */\n  private giftX2: (() => void) | null = null;\n',
  ],
]);
console.log('ok');
