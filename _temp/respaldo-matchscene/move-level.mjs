// Paso 6 (temporal): mueve un nivel del tutorial de MatchScene a match/tutorial/levels/<Clase>.ts, tal cual.
// this.<propio> queda; lo de la escena pasa a this.m.<x>. En la escena quedan reenvíos (métodos y get/set) con el mismo nombre.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const [, , CLS, PREFIX, KEEP = '', ACCESS = ''] = process.argv; // p. ej. L4 "^(g4|tickG4)" "g4Unfreeze" "tutDirector.l4"
const SCENE = path.resolve('src/scenes/MatchScene.ts');
const OUT = path.resolve(`src/scenes/match/tutorial/levels/${CLS}.ts`);
const keep = new Set(KEEP.split(',').filter(Boolean));
const re = new RegExp(PREFIX);
const text = fs.readFileSync(SCENE, 'utf8');
const program = ts.createProgram([SCENE], { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true, noEmit: true });
const checker = program.getTypeChecker();
const src = program.getSourceFile(SCENE);
const cls = src.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
const nameOf = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : ts.isConstructorDeclaration(m) ? 'constructor' : '?');
const members = new Map(cls.members.map((m) => [nameOf(m), m]));
const moved = cls.members.filter((m) => re.test(nameOf(m)) && !keep.has(nameOf(m)));
const own = new Set(moved.map(nameOf));
const usedOutside = new Map(); // nombre -> Set(usuario de la escena)
for (const m of cls.members) {
  const o = nameOf(m);
  if (own.has(o)) continue;
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword && own.has(n.name.text)) {
      if (!usedOutside.has(n.name.text)) usedOutside.set(n.name.text, new Set());
      usedOutside.get(n.name.text).add(o);
    }
    ts.forEachChild(n, v);
  };
  ts.forEachChild(m, v);
}
// también los usa el director (m.<x>) o la etapa de otros archivos: reenvío
for (const file of ['src/scenes/match/tutorial/TutorialDirector.ts']) {
  const t = fs.readFileSync(file, 'utf8');
  for (const x of own) if (new RegExp(`\\bm\\.${x}\\b`).test(t)) (usedOutside.get(x) ?? usedOutside.set(x, new Set()).get(x)).add('TutorialDirector');
}
const needPublic = new Set();
const imported = new Set();
const topOf = (n) => { while (n.parent && n.parent.kind !== ts.SyntaxKind.SourceFile) n = n.parent; return n; };
function moveText(m) {
  const start = m.getFullStart();
  let t = text.slice(start, m.getEnd());
  const edits = [];
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword && !own.has(n.name.text)) {
      edits.push(n.expression.getStart() - start + 4);
      if (members.has(n.name.text)) needPublic.add(n.name.text);
    }
    // un `this` suelto (p. ej. sfx(this, …)): era la escena -> this.m
    if (n.kind === ts.SyntaxKind.ThisKeyword && !(ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)) edits.push(n.getStart() - start + 4);
    if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
      const d = checker.getSymbolAtLocation(n)?.declarations?.[0];
      if (d && d.getSourceFile() === src) {
        const top = topOf(d);
        if (ts.isImportDeclaration(top)) imported.add(n.text);
        else if (top !== cls && top.kind !== ts.SyntaxKind.SourceFile) imported.add('#' + n.text); // let / función de módulo
      }
    }
    ts.forEachChild(n, v);
  };
  v(m);
  for (const e of edits.sort((a, b) => b - a)) t = t.slice(0, e) + '.m' + t.slice(e);
  const lead = m.getStart() - start;
  const body = t.slice(lead).replace(/^(private|public|protected)\s+/, '');
  const isPriv = !usedOutside.has(nameOf(m));
  return t.slice(0, lead) + (isPriv ? 'private ' : '') + body;
}
const parts = moved.map((m) => moveText(m).replace(/^(\r?\n)+/, ''));
const locals = [...imported].filter((x) => x.startsWith('#'));
if (locals.length) { console.log('USA let/funciones de módulo de MatchScene (no se mueve):', locals.join(', ')); process.exit(1); }
const outDir = path.dirname(OUT);
const fix = (mod) => {
  if (!mod.startsWith('.')) return mod;
  const r = path.relative(outDir, path.resolve(path.dirname(SCENE), mod)).split(path.sep).join('/');
  return r.startsWith('.') ? r : `./${r}`;
};
const impLines = [];
for (const s of src.statements) {
  if (!ts.isImportDeclaration(s) || !s.importClause) continue;
  const c = s.importClause;
  const mod = fix(s.moduleSpecifier.text);
  if (c.name && imported.has(c.name.text)) impLines.push(`import ${c.isTypeOnly ? 'type ' : ''}${c.name.text} from '${mod}';`);
  if (c.namedBindings && ts.isNamespaceImport(c.namedBindings) && imported.has(c.namedBindings.name.text)) impLines.push(`import * as ${c.namedBindings.name.text} from '${mod}';`);
  if (c.namedBindings && ts.isNamedImports(c.namedBindings)) {
    const names = c.namedBindings.elements.filter((e) => imported.has(e.name.text)).map((e) => `${e.isTypeOnly && !c.isTypeOnly ? 'type ' : ''}${e.propertyName ? `${e.propertyName.text} as ` : ''}${e.name.text}`);
    if (names.length) impLines.push(`import ${c.isTypeOnly ? 'type ' : ''}{ ${names.join(', ')} } from '${mod}';`);
  }
}
const HEAD = fs.readFileSync(process.env.HEAD_FILE, 'utf8').trimEnd();
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(OUT, [HEAD, "import type { MatchScene } from '../../../MatchScene';", ...impLines, '', `export class ${CLS} {`, '  constructor(private readonly m: MatchScene) {}', '', ...parts.map((p) => p.replace(/\s+$/, '') + '\n'), '}', ''].join('\n'));

// la escena: fuera lo movido; reenvíos donde estaba el primero
const fwd = [];
for (const m of moved) {
  const n = nameOf(m);
  if (!usedOutside.has(n) || [...usedOutside.get(n)].every((u) => u === 'TutorialDirector')) continue;
  const mods = (m.modifiers ?? []).filter((x) => x.kind !== ts.SyntaxKind.ReadonlyKeyword).map((x) => x.getText()).join(' ');
  if (ts.isMethodDeclaration(m)) {
    const params = m.parameters.map((p) => p.getText()).join(', ');
    const args = m.parameters.map((p) => p.name.getText()).join(', ');
    const ret = m.type ? `: ${m.type.getText()}` : '';
    fwd.push(`  ${mods ? mods + ' ' : ''}${n}(${params})${ret} {\n    return this.${ACCESS}.${n}(${args});\n  }`);
  } else {
    fwd.push(`  ${mods ? mods + ' ' : ''}get ${n}() {\n    return this.${ACCESS}.${n};\n  }\n  ${mods ? mods + ' ' : ''}set ${n}(v: ${CLS}['${n}']) {\n    this.${ACCESS}.${n} = v;\n  }`);
  }
}
let out = text;
const first = moved[0];
const insert = `\n  // (paso 6) el nivel vive en match/tutorial/levels/${CLS}.ts; aquí quedan reenvíos con el mismo nombre (se borran en el paso 15)\n` + fwd.join('\n');
for (const m of [...moved].sort((a, b) => b.getFullStart() - a.getFullStart())) out = m === first ? out.slice(0, m.getFullStart()) + insert + out.slice(m.getEnd()) : out.slice(0, m.getFullStart()) + out.slice(m.getEnd());
// miembros que el nivel lee: sin private
const s3 = ts.createSourceFile(SCENE, out, ts.ScriptTarget.Latest, true);
const c3 = s3.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
const cuts = [];
for (const m of c3.members) {
  if (!needPublic.has(nameOf(m))) continue;
  const pm = (m.modifiers ?? []).find((x) => x.kind === ts.SyntaxKind.PrivateKeyword || x.kind === ts.SyntaxKind.ProtectedKeyword);
  if (pm) cuts.push([pm.getStart(), pm.getEnd()]);
}
for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b).replace(/^\s+/, '');
const s4 = ts.createSourceFile(SCENE, out, ts.ScriptTarget.Latest, true);
const lastImp = [...s4.statements].filter(ts.isImportDeclaration).pop();
out = out.slice(0, lastImp.getEnd()) + `\nimport type { ${CLS} } from './match/tutorial/levels/${CLS}';` + out.slice(lastImp.getEnd());
fs.writeFileSync(SCENE, out);
console.log(`${CLS}: ${moved.length} miembros · reenvíos: ${fwd.length} · la escena deja de tener private en ${cuts.length}`);
console.log('usados fuera:', [...usedOutside].map(([k, v]) => `${k} [${[...v].join(',')}]`).join(' · '));
