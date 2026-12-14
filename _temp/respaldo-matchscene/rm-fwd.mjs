import fs from 'node:fs';
import ts from 'typescript';
// borra de la escena los reenvíos (cuerpo = this.<ctl>.x) que ya nadie usa (ni la escena ni scenes/). node _rmfwd.mjs nombre,nombre
const F = 'src/scenes/MatchScene.ts';
let t = fs.readFileSync(F, 'utf8');
const s = ts.createSourceFile(F, t, ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const want = new Set(process.argv[2].split(','));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
const others = walk('src').filter((f) => !f.endsWith('MatchScene.ts')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const cut = [];
for (const m of c.members) {
  const n = nm(m);
  if (!want.has(n)) continue;
  let used = new RegExp(`\\bm\\.${n}\\b`).test(others);
  for (const o of c.members) { if (nm(o) === n) continue; if (new RegExp(`this\\.${n}\\b`).test(o.getText())) used = true; }
  if (used) { console.log('se usa:', n); continue; }
  cut.push(m);
}
for (const m of cut.sort((a, b) => b.getFullStart() - a.getFullStart())) t = t.slice(0, m.getFullStart()) + t.slice(m.getEnd());
fs.writeFileSync(F, t);
console.log('borrados:', cut.map(nm).join(', '));
