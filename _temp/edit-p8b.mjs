import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    '    const fxDelay = r.swung ? 0 : this.bot.ch.swing(true, true, true);\n    if (!r.swung) this.bot.ch.holdFollowThrough(BOT_REMATE_HOLD_FRAME, BOT_REMATE_HOLD_MS);',
    '    // (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P8) si la raqueta aún no llegó (medido: ~130 ms tarde), la pelota la espera en el\n    // punto del golpe y el impacto sale cuando llega (antes 0: la pelota se iba antes que la raqueta). La física no cambia.\n    const fxDelay = r.swung ? this.bot.ch.msToImpact() : this.bot.ch.swing(true, true, true);\n    if (!r.swung) this.bot.ch.holdFollowThrough(BOT_REMATE_HOLD_FRAME, BOT_REMATE_HOLD_MS);',
  ],
  [
    '    bt.lift = REMATE.jump * RIVAL_REMATE_JUMP_K * Math.sin((Math.min(1, r.t / r.T) * Math.PI) / 2);\n',
    '    const top = REMATE.jump * RIVAL_REMATE_JUMP_K;\n    bt.lift = top * Math.sin((Math.min(1, r.t / r.T) * Math.PI) / 2);\n    // (25-11-2026, P8) remate TARDE (pasado el cierre): la pelota sigue bajando y la raqueta, arriba, quedaba muy por encima de ella; el\n    // dibujo baja con la pelota (solo dibujo: `lift` no cuenta para el golpe)\n    if (r.t > r.T) bt.lift = clamp(top - (REMATE.contactZ - this.ball.s.z), 0, top);\n',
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
