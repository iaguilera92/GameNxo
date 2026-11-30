import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    '  /** polvo de la carrera (runDust): última posición y hora medidas, distancia recorrida desde la última nube y hora de la última */\n  dust?:',
    '  /**\n   * (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P5) SOLO DIBUJO: tras un salto al instante hasta la pelota (snapToBall, dashBall) el\n   * sprite se dibuja corrido `dx`/`dy` hacia donde estaba y llega a su sitio en `ms` (el frame de impacto de la raqueta). La posición\n   * lógica ya saltó: no cambia el alcance ni el golpe.\n   */\n  snapVis?: { dx: number; dy: number; t0: number; ms: number };\n  /** polvo de la carrera (runDust): última posición y hora medidas, distancia recorrida desde la última nube y hora de la última */\n  dust?:',
  ],
  [
    '    const boost = (a === this.player ? this.aura.active : a === this.bot && !!this.botAura?.active) ? 1.1 + Math.sin(this.time.now / 70) * 0.015 : 1;\n    return placeActor(a.ch, a, boost);\n  }\n',
    '    const boost = (a === this.player ? this.aura.active : a === this.bot && !!this.botAura?.active) ? 1.1 + Math.sin(this.time.now / 70) * 0.015 : 1;\n    // (25-11-2026, P5) llegada suave al punto del golpe: solo se corre el dibujo y se devuelve la posición lógica\n    const r = this.snapVisRest(a);\n    if (!r.x && !r.y) return placeActor(a.ch, a, boost);\n    a.x += r.x;\n    a.y += r.y;\n    const p = placeActor(a.ch, a, boost);\n    a.x -= r.x;\n    a.y -= r.y;\n    return p;\n  }\n\n  /**\n   * (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P5) El personaje acaba de saltar al instante desde (ox, oy) hasta su posición: su\n   * dibujo sale de donde se veía y llega en `ms` (hitFxAt lo ajusta al frame de impacto). El rival online no: ya se desliza con netSnap.\n   */\n  private snapVisFrom(a: Actor, ox: number, oy: number, ms = SNAP_VIS_MAX_MS) {\n    if (a === this.bot && this.net) return;\n    const r = this.snapVisRest(a);\n    const dx = ox + r.x - a.x;\n    const dy = oy + r.y - a.y;\n    if (Math.hypot(dx, dy) < 2) return;\n    a.snapVis = { dx, dy, t0: this.time.now, ms };\n  }\n\n  /** Lo que le falta al dibujo para llegar (se apaga con curva: rápido al principio, suave al final). */\n  private snapVisRest(a: Actor) {\n    const v = a.snapVis;\n    if (!v) return { x: 0, y: 0 };\n    const u = (this.time.now - v.t0) / v.ms;\n    if (u >= 1 || u < 0) {\n      a.snapVis = undefined;\n      return { x: 0, y: 0 };\n    }\n    const k = (1 - u) * (1 - u);\n    return { x: v.dx * k, y: v.dy * k };\n  }\n',
  ],
  [
    "    this.tweens.killTweensOf(a);\n    this.hitDbg?.why(`snap${Math.round(Math.hypot(tx - a.x, ty - a.y))}`); // (diagnóstico dev.hitDebug)\n    a.x = tx;\n    a.y = ty;\n  }\n",
    "    this.tweens.killTweensOf(a);\n    this.hitDbg?.why(`snap${Math.round(Math.hypot(tx - a.x, ty - a.y))}`); // (diagnóstico dev.hitDebug)\n    const ox = a.x;\n    const oy = a.y;\n    a.x = tx;\n    a.y = ty;\n    this.snapVisFrom(a, ox, oy); // (25-11-2026, P5) el dibujo llega con la raqueta, no de golpe\n  }\n",
  ],
  [
    "        this.hitDbg?.why('dashBall');\n        this.bot.x = clamp(s.x + 14, B_X[0], B_X[1]);\n        const side = this.ball.power ? 8 : 16; // (28-11-2026, usuario) antes 28: quedaba lejos de la pelota\n        this.bot.y = clamp(s.y + (s.y > this.bot.y ? -side : side), Y_MIN, Y_MAX);\n",
    "        this.hitDbg?.why('dashBall');\n        const ox = this.bot.x;\n        const oy = this.bot.y;\n        this.bot.x = clamp(s.x + 14, B_X[0], B_X[1]);\n        const side = this.ball.power ? 8 : 16; // (28-11-2026, usuario) antes 28: quedaba lejos de la pelota\n        this.bot.y = clamp(s.y + (s.y > this.bot.y ? -side : side), Y_MIN, Y_MAX);\n        this.snapVisFrom(this.bot, ox, oy); // (25-11-2026, P5) el dibujo llega con la raqueta, no de golpe\n",
  ],
  [
    '    this.hitDbg?.hit(delayMs, bx, by, bz, this.ball.s.vx); // (diagnóstico dev.hitDebug)\n',
    '    this.hitDbg?.hit(delayMs, bx, by, bz, this.ball.s.vx); // (diagnóstico dev.hitDebug)\n    // (25-11-2026, P5) el que saltó a la pelota en ESTE frame llega con el dibujo justo en el frame de impacto de su raqueta\n    for (const a of [this.player, this.bot]) {\n      const v = a?.snapVis;\n      if (v && v.t0 === this.time.now) v.ms = clamp(delayMs, SNAP_VIS_MIN_MS, SNAP_VIS_MAX_MS);\n    }\n',
  ],
  [
    'const BOT_REMATE_LEAD_S = 0.13;\n',
    'const BOT_REMATE_LEAD_S = 0.13;\n/** (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P5) llegada SOLO DIBUJADA tras saltar a la pelota: entre 2 y 5 frames (hasta el impacto de la raqueta) */\nconst SNAP_VIS_MIN_MS = 34;\nconst SNAP_VIS_MAX_MS = 80;\n',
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
