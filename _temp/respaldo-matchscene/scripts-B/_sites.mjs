// sitios donde un método usa reenvíos: imprime la sentencia más interna que los contiene. node _sites.mjs m1,m2
import fs from 'node:fs';
import ts from 'typescript';
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const fwd = new Set(c.members.filter((m) => /this\.tutDirector\./.test(m.getText())).map(nm));
for (const want of process.argv[2].split(',')) {
  const m = c.members.find((x) => nm(x) === want && !fwd.has(nm(x)));
  if (!m) { console.log('## ' + want + ' (no está)'); continue; }
  const stmts = new Map();
  const v = (x) => {
    if (ts.isPropertyAccessExpression(x) && x.expression.kind === ts.SyntaxKind.ThisKeyword && fwd.has(x.name.text)) {
      let p = x; while (p.parent && !(ts.isStatement(p) && !ts.isBlock(p)) ) p = p.parent;
      // si la sentencia es un if/for, mostrar solo su cabecera
      stmts.set(p.getStart(), p);
    }
    ts.forEachChild(x, v);
  };
  ts.forEachChild(m, v);
  console.log('## ' + want + '  (línea ' + (s.getLineAndCharacterOfPosition(m.getStart()).line + 1) + ')');
  for (const [pos, p] of [...stmts].sort((a, b) => a[0] - b[0])) {
    let t = p.getText();
    if (ts.isIfStatement(p)) t = 'if (' + p.expression.getText() + ') ' + (ts.isBlock(p.thenStatement) ? '{…}' : p.thenStatement.getText()) + (p.elseStatement ? ' else …' : '');
    else if (t.length > 900) t = t.slice(0, 900) + ' …';
    console.log('  L' + (s.getLineAndCharacterOfPosition(pos).line + 1) + ': ' + t.replace(/\s*\r?\n\s*/g, ' ⏎ '));
  }
}
