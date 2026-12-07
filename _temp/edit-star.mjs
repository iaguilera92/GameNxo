import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    "import { DashFx } from '../fx/dashFx';\n",
    "import { DashFx } from '../fx/dashFx';\nimport { STAR_GLOW_MS, starPowerGlow } from '../fx/starPowerFx';\n",
  ],
  // bot / aliado / rivales del 2v2: al llenarse su barra
  [
    "    if (!isPlayer) {\n      this.botCombos.set(actor, next);\n    } else {",
    "    if (!isPlayer) {\n      this.botCombos.set(actor, next);\n      // (07-12-2026, usuario) su COMBO está listo: brillo de estrella 2,5 s (bot, aliado y rivales del 2v2)\n      if (before.energy < COMBO.max && next.energy >= COMBO.max) this.starGlow(actor);\n    } else {",
  ],
  // jugador: al llegarle la energía, el brillo de estrella en vez de los 4 destellos blancos
  [
    "    flash();\n    this.time.delayedCall(360, flash);\n    this.time.delayedCall(720, flash);\n    this.time.delayedCall(1080, flash);\n    this.time.delayedCall(1500, () => {\n      if (burstToken !== this.comboReadyBurstToken || this.playerCombo.used) return;\n      this.clearComboWhite();\n      this.startComboReadyGlow();\n    });\n  }\n",
    "    // (07-12-2026, usuario) al llegarle la energía: un destello blanco y el BRILLO DE ESTRELLA (Mario Kart) 2,5 s; luego el pulso de siempre\n    flash();\n    this.starGlow(this.player);\n    this.time.delayedCall(STAR_GLOW_MS, () => {\n      if (burstToken !== this.comboReadyBurstToken || this.playerCombo.used) return;\n      this.clearComboWhite();\n      this.startComboReadyGlow();\n    });\n  }\n\n  /** (07-12-2026) brillo de estrella sobre `a` (fx/starPowerFx.ts); uno a la vez por personaje y se corta al usar el COMBO */\n  private starGlows = new Map<Actor, () => void>();\n  private starGlow(a: Actor) {\n    this.starGlows.get(a)?.();\n    const stop = starPowerGlow(this, a.ch);\n    this.starGlows.set(a, stop);\n    this.time.delayedCall(STAR_GLOW_MS + 50, () => this.starGlows.get(a) === stop && this.starGlows.delete(a));\n  }\n  private stopStarGlow(a: Actor) {\n    this.starGlows.get(a)?.();\n    this.starGlows.delete(a);\n  }\n",
  ],
  // al usar el COMBO el brillo se apaga
  [
    "    this.stopComboReadyGlow();\n    this.comboReadyBurstToken++;\n    this.playerCombo = consumeCombo(this.playerCombo);",
    "    this.stopComboReadyGlow();\n    this.stopStarGlow(this.player);\n    this.comboReadyBurstToken++;\n    this.playerCombo = consumeCombo(this.playerCombo);",
  ],
  [
    "    const state = this.botCombos.get(actor);\n    if (state) this.botCombos.set(actor, consumeCombo(state));\n",
    "    const state = this.botCombos.get(actor);\n    if (state) this.botCombos.set(actor, consumeCombo(state));\n    this.stopStarGlow(actor);\n",
  ],
];
for (const [a, b] of edits) {
  const n = src.split(a).length - 1;
  if (n !== 1) throw new Error(`match ${n}: ${a.slice(0, 80)}`);
  src = src.replace(a, b);
}
if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(F, src);
console.log('ok');
