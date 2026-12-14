import fs from 'node:fs';
import ts from 'typescript';
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const fw = c.members.filter((m) => /this\.tutDirector\./.test(m.getText()));
const target = new Map();
for (const m of fw) { const t = m.getText(); const mm = t.match(/this\.tutDirector\.([\w.]+)/); target.set(nm(m), mm[1]); }
// definitions in level files
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
const defs = new Map();
for (const file of walk('src/scenes/match/tutorial')) {
  const ss = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  for (const st of ss.statements) if (ts.isClassDeclaration(st)) for (const m of st.members) if (m.name && ts.isIdentifier(m.name)) { if (!defs.has(m.name.text) || ts.isMethodDeclaration(m) || ts.isPropertyDeclaration(m)) defs.set(m.name.text, st.name.text + ': ' + m.getText().replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').slice(0, 260)); }
}
const seen = new Set();
for (const [n, t] of target) { const last = t.split('.').pop(); if (seen.has(n)) continue; seen.add(n); console.log(`${n} -> ${t}\n    ${defs.get(last) ?? '?'}`); }
