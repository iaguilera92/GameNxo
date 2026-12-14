// añade a <archivo> los import de MatchScene para los nombres dados (que no tenga ya). desde frontend/
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const [, , OUT, NAMES] = process.argv;
const want = new Set(NAMES.split(',').map((x) => x.trim()).filter(Boolean));
const SCENE = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(SCENE, fs.readFileSync(SCENE, 'utf8'), ts.ScriptTarget.Latest, true);
let t = fs.readFileSync(OUT, 'utf8');
const o = ts.createSourceFile(OUT, t, ts.ScriptTarget.Latest, true);
const have = new Set();
for (const st of o.statements) if (ts.isImportDeclaration(st) && st.importClause) { const c = st.importClause; if (c.name) have.add(c.name.text); if (c.namedBindings) { if (ts.isNamespaceImport(c.namedBindings)) have.add(c.namedBindings.name.text); else for (const e of c.namedBindings.elements) have.add(e.name.text); } }
const outDir = path.dirname(OUT);
const fix = (mod) => { if (!mod.startsWith('.')) return mod; const r = path.relative(outDir, path.resolve(path.dirname(SCENE), mod)).split(path.sep).join('/'); return r.startsWith('.') ? r : './' + r; };
const lines = [];
for (const st of s.statements) {
  if (!ts.isImportDeclaration(st) || !st.importClause) continue;
  const c = st.importClause; const mod = fix(st.moduleSpecifier.text);
  const ok = (n) => want.has(n) && !have.has(n);
  if (c.name && ok(c.name.text)) lines.push(`import ${c.isTypeOnly ? 'type ' : ''}${c.name.text} from '${mod}';`);
  if (c.namedBindings && ts.isNamespaceImport(c.namedBindings) && ok(c.namedBindings.name.text)) lines.push(`import * as ${c.namedBindings.name.text} from '${mod}';`);
  if (c.namedBindings && ts.isNamedImports(c.namedBindings)) {
    const ns = c.namedBindings.elements.filter((e) => ok(e.name.text)).map((e) => `${e.isTypeOnly && !c.isTypeOnly ? 'type ' : ''}${e.propertyName ? e.propertyName.text + ' as ' : ''}${e.name.text}`);
    if (ns.length) lines.push(`import ${c.isTypeOnly ? 'type ' : ''}{ ${ns.join(', ')} } from '${mod}';`);
  }
}
const last = [...o.statements].filter(ts.isImportDeclaration).pop();
t = t.slice(0, last.getEnd()) + '\n' + lines.join('\n') + t.slice(last.getEnd());
fs.writeFileSync(OUT, t);
console.log(lines.join('\n'));
