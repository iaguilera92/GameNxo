// mueve miembros sueltos de la escena a una clase de nivel ya existente (tal cual; this.x de la escena -> this.m.x). desde frontend/
// node _mm.mjs <Clase> <miembro,...> <acceso: tutDirector.l8>
import fs from 'node:fs';
import ts from 'typescript';
const [, , CLS, NAMES, ACCESS] = process.argv;
const SCENE = 'src/scenes/MatchScene.ts';
const OUT = `src/scenes/match/tutorial/levels/${CLS}.ts`;
const names = NAMES.split(',');
let text = fs.readFileSync(SCENE, 'utf8');
const src = ts.createSourceFile(SCENE, text, ts.ScriptTarget.Latest, true);
const cls = src.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
const nameOf = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const lt = fs.readFileSync(OUT, 'utf8');
const ls = ts.createSourceFile(OUT, lt, ts.ScriptTarget.Latest, true);
const lc = ls.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === CLS);
const own = new Set([...lc.members.map(nameOf), ...names]);
const moved = cls.members.filter((m) => names.includes(nameOf(m)));
if (moved.length !== names.length) throw new Error('faltan miembros');
const members = new Set(cls.members.map(nameOf));
const needPublic = new Set();
const parts = moved.map((m) => {
  const start = m.getFullStart();
  let t = text.slice(start, m.getEnd());
  const edits = [];
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword && !own.has(n.name.text)) { edits.push(n.expression.getStart() - start + 4); if (members.has(n.name.text)) needPublic.add(n.name.text); }
    if (n.kind === ts.SyntaxKind.ThisKeyword && !(ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)) edits.push(n.getStart() - start + 4);
    ts.forEachChild(n, v);
  };
  v(m);
  for (const e of edits.sort((a, b) => b - a)) t = t.slice(0, e) + '.m' + t.slice(e);
  return t.replace(/^(\r?\n)+/, '').replace(/\s+$/, '');
});
// forwarders + quitar de la escena
const fwd = moved.map((m) => {
  const n = nameOf(m);
  if (ts.isMethodDeclaration(m)) {
    const params = m.parameters.map((p) => p.getText()).join(', ');
    const args = m.parameters.map((p) => p.name.getText()).join(', ');
    const ret = m.type ? `: ${m.type.getText()}` : '';
    return `  ${n}(${params})${ret} {\n    return this.${ACCESS}.${n}(${args});\n  }`;
  }
  return `  get ${n}() {\n    return this.${ACCESS}.${n};\n  }\n  set ${n}(v: ${CLS}['${n}']) {\n    this.${ACCESS}.${n} = v;\n  }`;
});
const first = [...moved].sort((a, b) => a.getFullStart() - b.getFullStart())[0];
let out = text;
for (const m of [...moved].sort((a, b) => b.getFullStart() - a.getFullStart())) {
  const ins = m === first ? `\n  // (paso 6) vive en match/tutorial/levels/${CLS}.ts; aquí quedan reenvíos con el mismo nombre (se borran en el paso 15)\n` + fwd.join('\n') : '';
  out = out.slice(0, m.getFullStart()) + ins + out.slice(m.getEnd());
}
const s3 = ts.createSourceFile(SCENE, out, ts.ScriptTarget.Latest, true);
const c3 = s3.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
const cuts = [];
for (const m of c3.members) {
  if (!needPublic.has(nameOf(m))) continue;
  const pm = (m.modifiers ?? []).find((x) => x.kind === ts.SyntaxKind.PrivateKeyword || x.kind === ts.SyntaxKind.ProtectedKeyword);
  if (pm) cuts.push([pm.getStart(), pm.getEnd()]);
}
for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b).replace(/^\s+/, '');
if (!new RegExp(`import type \\{ ${CLS} \\}`).test(out)) {
  const s4 = ts.createSourceFile(SCENE, out, ts.ScriptTarget.Latest, true);
  const lastImp = [...s4.statements].filter(ts.isImportDeclaration).pop();
  out = out.slice(0, lastImp.getEnd()) + `\nimport type { ${CLS} } from './match/tutorial/levels/${CLS}';` + out.slice(lastImp.getEnd());
}
fs.writeFileSync(SCENE, out);
const end = lc.getEnd() - 1; // la llave final
fs.writeFileSync(OUT, lt.slice(0, end).replace(/\s+$/, '') + '\n' + parts.map((p) => '  ' + p.replace(/^\s+/, '')).join('\n') + '\n' + lt.slice(end));
console.log(CLS, 'movidos', names.join(','), '· sin private en la escena:', cuts.length, [...needPublic].join(','));
