// quién usa cada miembro de un prefijo (fuera de los miembros de ese prefijo). Correr desde frontend/: node ../_temp/respaldo-matchscene/uses.mjs "^g5"
import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
const re = new RegExp(process.argv[2]);
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const group = new Set(c.members.map(nm).filter((n) => re.test(n)));
const uses = new Map();
for (const m of c.members) {
  const owner = nm(m);
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) {
      const x = n.name.text;
      if (group.has(x) && !group.has(owner)) { if (!uses.has(x)) uses.set(x, new Set()); uses.get(x).add(owner); }
    }
    ts.forEachChild(n, v);
  };
  ts.forEachChild(m, v);
}
for (const g of group) console.log(g.padEnd(18), uses.has(g) ? [...uses.get(g)].join(', ') : '(solo el nivel)');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
for (const file of walk('src/scenes/match')) {
  const t = fs.readFileSync(file, 'utf8');
  const hits = [...new Set([...t.matchAll(/\bm\.(\w+)/g)].map((x) => x[1]).filter((x) => group.has(x)))];
  if (hits.length) console.log('  en', file, ':', hits.join(', '));
}
