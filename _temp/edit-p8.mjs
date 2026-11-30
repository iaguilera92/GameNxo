import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    "import { LOB_SMASH, LobTracker, REMATE } from '../logic/LobSmash';\n",
    "import { LOB_SMASH, LobTracker, REMATE, predictAtHeight } from '../logic/LobSmash';\n",
  ],
  [
    '    if (Math.hypot(bt.x - st.x, (bt.y - st.y) * 1.25) > LOB_SMASH.radius * 1.8) return false;\n',
    '    const spot = this.botRemateSpot(s); // (25-11-2026, P8) bajo el punto del golpe, no en el bote\n    if (Math.hypot(bt.x - spot.x, (bt.y - spot.y) * 1.25) > LOB_SMASH.radius * 1.8) return false;\n',
  ],
  [
    '    const tx = clamp(st.x + 10, B_X[0], B_X[1]);\n    const ty = clamp(st.y, Y_MIN, Y_MAX);\n',
    '    // (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P8) se para bajo el punto donde va a golpear la pelota (a REMATE.contactZ),\n    // no en el círculo del bote: salta en el sitio y antes golpeaba con la pelota a ~260 de él (3,4 veces el alcance)\n    const spot = this.botRemateSpot(this.ball.s);\n    const tx = clamp(spot.x + 15, B_X[0], B_X[1]);\n    const ty = clamp(spot.y, Y_MIN, Y_MAX);\n',
  ],
  [
    '  private startBotRemate() {\n',
    '  /**\n   * (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P8) Dónde remata el BOT el globo: bajo la pelota cuando baje a REMATE.contactZ (la\n   * altura de su raqueta en lo alto del salto). Sin esa predicción, el bote (círculo) como antes.\n   */\n  private botRemateSpot(s: BallState) {\n    const p = predictAtHeight(s, REMATE.contactZ);\n    return p ?? { x: this.lob.state.x, y: this.lob.state.y };\n  }\n\n  private startBotRemate() {\n',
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
