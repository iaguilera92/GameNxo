// qué métodos de la escena siguen usando los reenvíos a los niveles (this.tutDirector.*). desde frontend/
import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
import { pathToFileURL } from 'node:url';
const { themeOf } = await import(pathToFileURL(process.cwd() + '/tools/match-owners.mjs').href);
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const fwd = new Set(c.members.filter((m) => /this\.tutDirector\./.test(m.getText())).map(nm));
const out = [];
for (const m of c.members) {
  const n = nm(m);
  if (fwd.has(n)) continue;
  const used = new Set();
  const v = (x) => { if (ts.isPropertyAccessExpression(x) && x.expression.kind === ts.SyntaxKind.ThisKeyword && fwd.has(x.name.text)) used.add(x.name.text); ts.forEachChild(x, v); };
  ts.forEachChild(m, v);
  if (used.size) out.push({ n, theme: themeOf(n), used: [...used] });
}
const part = out.filter((o) => o.theme !== 'tutorial');
const tut = out.filter((o) => o.theme === 'tutorial');
console.log(`reenvíos: ${fwd.size} · métodos del PARTIDO que los usan: ${part.length} · métodos de la guía en la escena: ${tut.length}`);
console.log('PARTIDO:'); for (const o of part.sort((a, b) => a.n.localeCompare(b.n))) console.log(`  ${o.n} [${o.theme}]: ${o.used.join(', ')}`);
console.log('GUÍA (en la escena):'); for (const o of tut.sort((a, b) => a.n.localeCompare(b.n))) console.log(`  ${o.n}: ${o.used.length} reenvíos`);
