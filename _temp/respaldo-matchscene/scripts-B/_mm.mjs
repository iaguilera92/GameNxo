// mueve miembros de la escena a una clase YA existente (tal cual; this.x de la escena -> this.m.x), con reenvíos solo si alguien de fuera los usa.
// desde frontend/: node _mm.mjs <archivo destino> <Clase> <miembro,...> <acceso: tutDirector> [viejo:nuevo,...]
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const [, , OUT, CLS, NAMES, ACCESS, REN = ''] = process.argv;
const SCENE = 'src/scenes/MatchScene.ts';
const names = NAMES.split(',');
const ren = new Map(REN.split(',').filter(Boolean).map((x) => x.split(':')));
const nn = (n) => ren.get(n) ?? n;
const text = fs.readFileSync(SCENE, 'utf8');
const program = ts.createProgram([SCENE], { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true, noEmit: true });
const checker = program.getTypeChecker();
const src = program.getSourceFile(SCENE);
const cls = src.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
const nameOf = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const lt = fs.readFileSync(OUT, 'utf8');
const ls = ts.createSourceFile(OUT, lt, ts.ScriptTarget.Latest, true);
const lc = ls.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === CLS);
const ownTarget = new Set(lc.members.map(nameOf));
const own = new Set(names);
for (const n of names) if (ownTarget.has(nn(n))) throw new Error('ya existe en el destino: ' + nn(n));
const moved = cls.members.filter((m) => own.has(nameOf(m)));
if (moved.length !== names.length) throw new Error('faltan miembros: ' + names.filter((n) => !moved.some((m) => nameOf(m) === n)));
const members = new Set(cls.members.map(nameOf));
// quién usa lo movido desde fuera (escena o archivos de scenes/, salvo el destino)
const usedOutside = new Set();
for (const m of cls.members) {
  if (own.has(nameOf(m))) continue;
  const v = (n) => { if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword && own.has(n.name.text)) usedOutside.add(n.name.text); ts.forEachChild(n, v); };
  ts.forEachChild(m, v);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
for (const file of walk('src')) {
  if (path.resolve(file) === path.resolve(OUT) || path.resolve(file) === path.resolve(SCENE)) continue;
  const t = fs.readFileSync(file, 'utf8');
  for (const x of own) if (new RegExp(`\\bm\\.${x}\\b`).test(t)) usedOutside.add(x);
}
const needPublic = new Set();
const topOf = (n) => { while (n.parent && n.parent.kind !== ts.SyntaxKind.SourceFile) n = n.parent; return n; };
const locals = new Set();
const imported = new Set();
const parts = moved.map((m) => {
  const start = m.getFullStart();
  let t = text.slice(start, m.getEnd());
  const edits = []; // [pos, insert] o [pos, len, repl]
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) {
      if (!own.has(n.name.text)) { edits.push([n.expression.getEnd() - start, 0, '.m']); if (members.has(n.name.text)) needPublic.add(n.name.text); }
      else if (ren.has(n.name.text)) edits.push([n.name.getStart() - start, n.name.text.length, nn(n.name.text)]);
    }
    if (n.kind === ts.SyntaxKind.ThisKeyword && !(ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)) edits.push([n.getEnd() - start, 0, '.m']);
    if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
      const d = checker.getSymbolAtLocation(n)?.declarations?.[0];
      if (d && d.getSourceFile() === src) { const top = topOf(d); if (ts.isImportDeclaration(top)) imported.add(n.text); else if (top !== cls && top.kind !== ts.SyntaxKind.SourceFile) locals.add(n.text); }
    }
    ts.forEachChild(n, v);
  };
  v(m);
  if (ren.has(nameOf(m))) edits.push([m.name.getStart() - start, m.name.text.length, nn(nameOf(m))]);
  for (const [p, len, r] of edits.sort((a, b) => b[0] - a[0])) t = t.slice(0, p) + r + t.slice(p + len);
  const lead = m.getStart() - start;
  let body = t.slice(lead);
  if (usedOutside.has(nameOf(m))) body = body.replace(/^(private|protected)\s+/, '');
  return (t.slice(0, lead) + body).replace(/^(\r?\n)+/, '').replace(/\s+$/, '');
});
if (locals.size) { console.log('USA let/funciones de módulo de MatchScene:', [...locals].join(', ')); process.exit(1); }
const fwd = moved.filter((m) => usedOutside.has(nameOf(m))).map((m) => {
  const n = nameOf(m);
  const mods = (m.modifiers ?? []).filter((x) => x.kind !== ts.SyntaxKind.ReadonlyKeyword).map((x) => x.getText()).join(' ');
  if (ts.isMethodDeclaration(m)) {
    const params = m.parameters.map((p) => p.getText()).join(', ');
    const args = m.parameters.map((p) => p.name.getText()).join(', ');
    const ret = m.type ? `: ${m.type.getText()}` : '';
    const tps = m.typeParameters ? `<${m.typeParameters.map((p) => p.getText()).join(', ')}>` : '';
    return `  ${mods ? mods + ' ' : ''}${n}${tps}(${params})${ret} {\n    return this.${ACCESS}.${nn(n)}(${args});\n  }`;
  }
  return `  ${mods ? mods + ' ' : ''}get ${n}() {\n    return this.${ACCESS}.${nn(n)};\n  }\n  ${mods ? mods + ' ' : ''}set ${n}(v: ${CLS}['${nn(n)}']) {\n    this.${ACCESS}.${nn(n)} = v;\n  }`;
});
let out = text;
const rel = path.relative('src/scenes', OUT).split(path.sep).join('/').replace(/\.ts$/, '');
for (const m of [...moved].sort((a, b) => b.getFullStart() - a.getFullStart())) {
  const f = moved.indexOf(m);
  const n = nameOf(m);
  const ins = usedOutside.has(n) ? `\n  // (paso 6) vive en ${rel}.ts${ren.has(n) ? ` como ${nn(n)}` : ''}; reenvío con el mismo nombre (se borra en el paso 15)\n` + fwd.find((x) => new RegExp(`^  (\\w+ )*(get )?${n}\\(`).test(x)) : '';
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
fs.writeFileSync(SCENE, out);
const end = lc.getEnd() - 1;
fs.writeFileSync(OUT, lt.slice(0, end).replace(/\s+$/, '') + '\n' + parts.map((p) => '  ' + p.replace(/^\s+/, '')).join('\n') + '\n' + lt.slice(end));
console.log(CLS, 'movidos', moved.length, '· reenvíos', fwd.length, '· sin private en la escena:', cuts.length);
console.log('imports que necesita:', [...imported].join(', '));
