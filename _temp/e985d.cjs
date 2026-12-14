const fs = require('fs');
const f = 'src/domain/defensivePowers.ts';
let s = fs.readFileSync(f, 'utf8');
const lines = s.split(/(?<=\n)/);
const out = lines.filter((l) => !l.includes("{ id: 'flip', name: 'VOLTERETA'")).map((l) => l.includes('VOLTERETA y PATINAJE: lo mismo') ? l.replace('VOLTERETA y PATINAJE: lo mismo', 'PATINAJE (cambio 985: la VOLTERETA se quitó): lo mismo') : l);
if (out.length !== lines.length - 1) throw new Error('flip line');
fs.writeFileSync(f, out.join(''));
console.log('ok');
