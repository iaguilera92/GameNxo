import fs from 'node:fs';
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/';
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
apply('frontend/src/scenes/MatchScene.ts', [
  [
    "    flash();\n    this.starGlow(this.player);\n",
    "    flash();\n    this.starGlow(this.player);\n    // el rival online (y el compañero del 2v2) también ve tu brillo\n    const starTag = this.net2Tag(this.player);\n    if (starTag) this.net?.sendAction('combo-ready', starTag);\n",
  ],
  [
    "    if (m.kind === 'combo-pause' || m.kind === 'precision-aim') {\n      this.netRemoteComboPause(actor);\n    } else if",
    "    if (m.kind === 'combo-pause' || m.kind === 'precision-aim') {\n      this.netRemoteComboPause(actor);\n    } else if (m.kind === 'combo-ready') {\n      this.starGlow(actor); // (07-12-2026) su COMBO está listo: su brillo de estrella\n    } else if",
  ],
  [
    "    else if (a.kind === 'combo-pause' || a.kind === 'precision-aim') this.netRemoteComboPause(this.bot);\n",
    "    else if (a.kind === 'combo-pause' || a.kind === 'precision-aim') this.netRemoteComboPause(this.bot);\n    else if (a.kind === 'combo-ready') this.starGlow(this.bot); // (07-12-2026) su COMBO está listo: su brillo de estrella\n",
  ],
]);
apply('frontend/src/net/protocol.ts', [
  ["  | 'def-fail';", "  | 'def-fail'\n  | 'combo-ready'; // (07-12-2026) el COMBO de quien lo envía está listo: brillo de estrella sobre él"],
]);
apply('backend/src/socket/events/protocol.ts', [
  ["  | 'def-fail'\n", "  | 'def-fail'\n  | 'combo-ready'\n"],
]);
console.log('ok');
