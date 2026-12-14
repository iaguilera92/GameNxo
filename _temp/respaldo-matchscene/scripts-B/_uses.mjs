import fs from 'node:fs';
import ts from 'typescript';
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const re = new RegExp(process.argv[2]);
for (const m of c.members) { const t = m.getText(); const n = (t.match(re) || []).length; if (n) console.log(nm(m).padEnd(28), n, s.getLineAndCharacterOfPosition(m.getStart()).line + 1); }
