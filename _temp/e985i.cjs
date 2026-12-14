const edit = require('./rep.cjs');
edit('docs/BASE-DE-DATOS.md', [[`VOLTERETA y PATINAJE reutilizan otros.`, `PATINAJE reutiliza otros (la VOLTERETA se quitó en el cambio 985).`]]);
edit('docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md', [[`| Aterrizaje (SUPERSALTO y VOLTERETA) | \`fx/aterrizaje.webp\` | 8 (384 × 268, 20) | \`fx/defensiveFx.ts\`: \`LANDING_FX\`, \`jumpLand\`, \`flipLand\` |`, `| Aterrizaje (SUPERSALTO; la VOLTERETA se quitó, cambio 985) | \`fx/aterrizaje.webp\` | 8 (384 × 268, 20) | \`fx/defensiveFx.ts\`: \`LANDING_FX\`, \`jumpLand\` |`]]);
edit('docs/DEMOS-PODERES.md', [[`humo de la SOMBRA, caída de la VOLTERETA.`, `humo de la SOMBRA.`]]);
const fs = require('fs');
const f = 'docs/ECONOMIA.md';
const s = fs.readFileSync(f, 'utf8');
const ls = s.split(/(?<=\n)/);
const out = ls.filter((l) => !l.startsWith('| DEFENSIVO Voltereta |') && !/^\| ULTI Meteoritos \|/i.test(l));
console.log('economia quitadas', ls.length - out.length);
fs.writeFileSync(f, out.join(''));

