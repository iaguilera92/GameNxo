import fs from 'node:fs';
import ts from 'typescript';
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const isFwd = (m) => { const t = m.getText(); return /^\s*(private |public )?(get |set )?\w+\([^)]*\)[^{]*\{\s*(return )?this\.tutDirector\.[\w.]+(\([^)]*\))?( = v)?;\s*\}$/.test(t); };
const fwd = new Map();
for (const m of c.members) if (isFwd(m)) fwd.set(nm(m), m.getText().match(/this\.tutDirector\.([\w.]+)/)[1]);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
const users = new Map([...fwd.keys()].map((k) => [k, new Set()]));
for (const file of walk('src/scenes/match')) { const t = fs.readFileSync(file, 'utf8'); for (const k of fwd.keys()) if (new RegExp(`\\bm\\.${k}\\b`).test(t)) users.get(k).add(file.split('/').pop().replace('.ts', '')); }
for (const m of c.members) { if (isFwd(m)) continue; const v = (x) => { if (ts.isPropertyAccessExpression(x) && x.expression.kind === ts.SyntaxKind.ThisKeyword && fwd.has(x.name.text)) users.get(x.name.text).add('escena:' + nm(m)); ts.forEachChild(x, v); }; ts.forEachChild(m, v); }
let unused = 0;
for (const [k, t] of fwd) { const u = [...users.get(k)]; if (!u.length) unused++; console.log(k.padEnd(26), t.padEnd(30), u.join(' ')); }
console.log('reenvíos:', fwd.size, 'sin uso:', unused);
