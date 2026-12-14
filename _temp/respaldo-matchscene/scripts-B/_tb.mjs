import fs from 'node:fs';
const h = fs.readFileSync('src/scenes/match/tutorial/TutorialHooks.ts', 'utf8');
const body = h.slice(h.indexOf('export interface TutorialHooks'), h.indexOf('export const NO_TUTORIAL'));
let group = 'paso 5';
const out = [];
const lines = body.split('\n');
for (let i = 0; i < lines.length; i++) {
  const g = lines[i].match(/\/\/ --- \((.*)\)/); if (g) { group = g[1]; out.push(`  [${group}]`); continue; }
  const d = lines[i].match(/^\s*\/\*\* (.*) \*\/$/);
  if (d && lines[i + 1]) { const n = lines[i + 1].trim().match(/^(\w+)\(/); if (n) out.push(`    ${n[1]}: ${d[1]}`); }
}
fs.writeFileSync('../_temp/respaldo-matchscene/tabla-ganchos.txt', out.join('\n'));
console.log(out.length);
