// quita de MatchScene.ts los import que quedaron sin usar (según tsc TS6133 en las líneas de import). desde frontend/
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const F = 'src/scenes/MatchScene.ts';
let out = '';
try { execSync('npx tsc --noEmit', { stdio: 'pipe' }); } catch (e) { out = String(e.stdout); }
const unused = [...out.matchAll(/src\/scenes\/MatchScene\.ts\((\d+),\d+\): error TS6133: '(\w+)' is declared but its value is never read\./g)];
const L = fs.readFileSync(F, 'utf8').split('\n');
let n = 0;
for (const [, line, name] of unused) {
  const i = Number(line) - 1;
  if (!/^import |^\s+\w+,?\s*$/.test(L[i]) && !L[i].includes(' from ')) continue;
  const before = L[i];
  L[i] = L[i].replace(new RegExp(`,\\s*(type\\s+)?${name}(?=[,\\s}])`), '').replace(new RegExp(`(?<=\\{\\s*)(type\\s+)?${name}\\s*,\\s*`), '');
  if (L[i] !== before) n++;
}
fs.writeFileSync(F, L.join('\n'));
console.log(`import quitados: ${n} de ${unused.length}`);
