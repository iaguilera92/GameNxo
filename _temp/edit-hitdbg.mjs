import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    "import { DashFx } from '../fx/dashFx';\n",
    "import { DashFx } from '../fx/dashFx';\nimport { HitDebug, type HitActor } from '../fx/hitDebug';\n",
  ],
  [
    '  private ally: Actor | null = null;\n',
    "  private ally: Actor | null = null;\n  /** (25-11-2026) diagnóstico de precisión de los golpes (fx/hitDebug.ts): solo con localStorage dev.hitDebug = '1' */\n  private hitDbg: HitDebug | null = null;\n",
  ],
  [
    '    registerNxoAnims(this); // (25-11-2026) animaciones de los personajes recién cargados (preload)\n',
    "    registerNxoAnims(this); // (25-11-2026) animaciones de los personajes recién cargados (preload)\n    this.hitDbg = devFlagOn('dev.hitDebug') ? new HitDebug(this, () => this.hitDbgActors(), () => this.ball.sprite) : null;\n",
  ],
  [
    '    if (this.paused) return;\n    this.coach.tick(deltaMs);',
    '    if (this.paused) return;\n    this.hitDbg?.frame(); // (diagnóstico dev.hitDebug) posiciones al empezar el frame\n    this.coach.tick(deltaMs);',
  ],
  [
    '    this.ball.holdVisual(delayMs, bx, by, bz);\n',
    '    this.hitDbg?.hit(delayMs, bx, by, bz, this.ball.s.vx); // (diagnóstico dev.hitDebug)\n    this.ball.holdVisual(delayMs, bx, by, bz);\n',
  ],
  [
    '    this.tweens.killTweensOf(a);\n    a.x = tx;\n    a.y = ty;\n  }\n',
    "    this.tweens.killTweensOf(a);\n    this.hitDbg?.why(`snap${Math.round(Math.hypot(tx - a.x, ty - a.y))}`); // (diagnóstico dev.hitDebug)\n    a.x = tx;\n    a.y = ty;\n  }\n\n  /** (diagnóstico dev.hitDebug) personajes del partido para fx/hitDebug.ts */\n  private hitDbgActors(): HitActor[] {\n    const out: HitActor[] = [];\n    const add = (a: Actor | null | undefined, who: HitActor['who']) => {\n      if (a && !out.some((o) => o.ch === a.ch)) out.push({ who, ch: a.ch, x: a.x, y: a.y, dir: a.dir, lift: a.lift });\n    };\n    add(this.player, 'usuario');\n    add(this.ally, 'aliado');\n    add(this.bot, this.net ? 'online' : 'bot');\n    for (const r of this.rivalActors) add(r, 'rival2');\n    return out;\n  }\n",
  ],
  [
    '  private forcedHit() {\n',
    "  private forcedHit() {\n    this.hitDbg?.why('forced');\n",
  ],
  [
    '  private lungeShot() {\n',
    "  private lungeShot() {\n    this.hitDbg?.why('lunge');\n",
  ],
  [
    '  private slowmoShot(side: number) {\n',
    "  private slowmoShot(side: number) {\n    this.hitDbg?.why('slowmo');\n",
  ],
  [
    '  private fireImpact(resist = false) {\n',
    "  private fireImpact(resist = false) {\n    this.hitDbg?.why('impact');\n",
  ],
  [
    '        this.bot.x = clamp(s.x + 14, B_X[0], B_X[1]);\n',
    "        this.hitDbg?.why('dashBall');\n        this.bot.x = clamp(s.x + 14, B_X[0], B_X[1]);\n",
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
