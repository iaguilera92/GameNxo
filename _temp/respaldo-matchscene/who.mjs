import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
for (const n of process.argv.slice(2)) {
  const users = new Set();
  for (const o of c.members) { const on = nm(o); if (on===n) continue; const v=(x)=>{ if (ts.isPropertyAccessExpression(x)&&x.expression.kind===ts.SyntaxKind.ThisKeyword&&x.name.text===n) users.add(on); ts.forEachChild(x,v)}; ts.forEachChild(o,v); }
  const files=[]; const walk=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(d+'/'+x.name):x.name.endsWith('.ts')?[d+'/'+x.name]:[]);
  for (const file of walk('src/scenes/match')) if (new RegExp('\\b(m|this\\.m)\\.'+n+'\\b').test(fs.readFileSync(file,'utf8'))) files.push(file.split('/').pop());
  console.log(n, '=> escena:', [...users].join('/'), '| archivos:', files.join('/'));
}
