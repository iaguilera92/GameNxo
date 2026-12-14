// borra de MatchScene los reenvíos (this.tutDirector.*) que ya nadie usa: los que tsc marca TS6133 y, con --all, los no usados en ningún lado.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import ts from 'typescript';
const F = 'src/scenes/MatchScene.ts';
let out = '';
try { execSync('npx tsc --noEmit', { stdio: 'pipe' }); } catch (e) { out = String(e.stdout); }
const names = new Set([...out.matchAll(/MatchScene\.ts\(\d+,\d+\): error TS6133: '(\w+)' is declared/g)].map((m) => m[1]));
let t = fs.readFileSync(F, 'utf8');
const s = ts.createSourceFile(F, t, ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const cut = c.members.filter((m) => names.has(nm(m)) && /this\.tutDirector\./.test(m.getText()));
for (const m of [...cut].sort((a, b) => b.getFullStart() - a.getFullStart())) {
  // la línea de comentario "(paso 6) ... reenvío" que va justo antes se queda si hay más reenvíos debajo; se borra el miembro con su trivia propia
  t = t.slice(0, m.getFullStart()) + t.slice(m.getEnd());
}
// comentarios "(paso 6) ... reenv" que quedaron sin ningún reenvío debajo
t = t.replace(/\n  \/\/ \(paso 6\)[^\n]*reenv[^\n]*(?=\n  (?!(?:private |public )?(?:get |set )?\w+\([^)]*\)[^{]*\{\n    (?:return )?this\.tutDirector))/g, '');
fs.writeFileSync(F, t);
console.log('reenvíos borrados:', cut.map(nm).join(', ') || 'ninguno');
