import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const isG9 = (n) => /^(g9|tickG9|guideG9)/.test(n) && !/^(g9c|tickG9c)/.test(n);
const isG9c = (n) => /^(g9c|tickG9c)/.test(n);
const g9 = c.members.filter((m) => isG9(nm(m)));
for (const m of g9) {
  const n = nm(m); const users = new Set(); 
  for (const o of c.members) { const on = nm(o); if (on===n) continue; const v=(x)=>{ if (ts.isPropertyAccessExpression(x)&&x.expression.kind===ts.SyntaxKind.ThisKeyword&&x.name.text===n) users.add(on); ts.forEachChild(x,v)}; ts.forEachChild(o,v); }
  const kind = ts.isMethodDeclaration(m)?'M':ts.isPropertyDeclaration(m)?'F':'A';
  const lines = s.getLineAndCharacterOfPosition(m.getEnd()).line - s.getLineAndCharacterOfPosition(m.getStart()).line + 1;
  const u=[...users]; const c9=u.filter(isG9c); const out=u.filter(x=>!isG9(x)&&!isG9c(x));
  console.log(kind, n.padEnd(26), String(lines).padStart(4), c9.length?'G9C:'+c9.join('/'):'', out.length?'OUT:'+out.slice(0,6).join('/')+(out.length>6?'…'+out.length:''):'');
}
// what g9 methods use from g9c
const used = new Set();
for (const m of g9) { const v=(x)=>{ if (ts.isPropertyAccessExpression(x)&&x.expression.kind===ts.SyntaxKind.ThisKeyword&&isG9c(x.name.text)) used.add(nm(m)+'->'+x.name.text); ts.forEachChild(x,v)}; ts.forEachChild(m,v); }
console.log('G9 usa g9c:', [...used].join(' '));

