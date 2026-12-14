// los niveles, GuideDim y el director dejan de usar los reenvíos de la escena: van directo (el director por this.<nivel>, el resto por
// m.tutDirector.<nivel>). Después se borran todos los reenvíos de MatchScene. desde frontend/
import fs from 'node:fs';
import ts from 'typescript';
const SCENE = 'src/scenes/MatchScene.ts';
const DIR = 'src/scenes/match/tutorial/TutorialDirector.ts';
let t = fs.readFileSync(SCENE, 'utf8');
const s = ts.createSourceFile(SCENE, t, ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const isFwd = (m) => /^\s*(private |public )?(get |set )?\w+\([^)]*\)[^{]*\{\s*(return )?this\.tutDirector\.[\w.]+(\([^)]*\))?( = v)?;\s*\}$/.test(m.getText());
const fwd = new Map();
const fwdNodes = c.members.filter(isFwd);
for (const m of fwdNodes) fwd.set(nm(m), m.getText().match(/this\.tutDirector\.([\w.]+?)(\(|;| =)/)[1]);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
const names = [...fwd.keys()].sort((a, b) => b.length - a.length);
const re = new RegExp(`(?<![\\w$.])(this\\.m|m)\\.(${names.join('|')})\\b`, 'g');
let total = 0;
for (const file of walk('src/scenes/match')) {
  let x = fs.readFileSync(file, 'utf8');
  const isDir = file.endsWith('TutorialDirector.ts');
  let n = 0;
  x = x.replace(re, (all, head, name) => { n++; const tg = fwd.get(name); return isDir ? `this.${tg}` : `${head}.tutDirector.${tg}`; });
  if (n) { fs.writeFileSync(file, x); console.log(file.split('/').pop(), n); total += n; }
}
// la escena: fuera todos los reenvíos y sus comentarios "(paso 6) ... reenv..."
for (const m of [...fwdNodes].sort((a, b) => b.getFullStart() - a.getFullStart())) t = t.slice(0, m.getFullStart()) + t.slice(m.getEnd());
t = t.replace(/\n  \/\/ \(paso 6\)[^\n]*reenv[^\n]*/g, '');
// los import de tipos de los niveles que solo usaban los set de los reenvíos
fs.writeFileSync(SCENE, t);
console.log('cambios:', total, '· reenvíos borrados:', fwdNodes.length);
