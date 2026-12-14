import fs from 'node:fs';
import ts from 'typescript';
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const re = new RegExp(process.argv[2], 'i');
const sel = c.members.filter((m) => re.test(nm(m)));
const set = new Set(sel.map(nm));
for (const m of sel) {
  const n = nm(m); const users = new Set();
  for (const o of c.members) { const on = nm(o); if (set.has(on)) continue; const v = (x) => { if (ts.isPropertyAccessExpression(x) && x.expression.kind === ts.SyntaxKind.ThisKeyword && x.name.text === n) users.add(on); ts.forEachChild(x, v) }; ts.forEachChild(o, v); }
  const a = s.getLineAndCharacterOfPosition(m.getStart()).line + 1, b = s.getLineAndCharacterOfPosition(m.getEnd()).line + 1;
  const kind = ts.isMethodDeclaration(m) ? 'M' : ts.isPropertyDeclaration(m) ? 'F' : ts.isGetAccessor(m) ? 'G' : 'A';
  console.log(kind, n.padEnd(26), String(a).padStart(6), String(b - a + 1).padStart(4), '|', [...users].slice(0, 12).join('/'), users.size > 12 ? '…' + users.size : '');
}
