// lo movido a los niveles es idÃ©ntico al original (salvo this.m. / this.sf. y la visibilidad); el resto de la escena, igual.
// desde frontend/: node ../_temp/respaldo-matchscene/verify-level.mjs <respaldo de la escena> <Clase>[,<Clase>â€¦] [<archivo viejo de un nivel>:<Clase>]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
const [, , BACKUP, CLSS, OLDLVL] = process.argv;
const norm = (s) => s.replace(/this\.(m|sf|l6|l8|l9c|gs)\./g, 'this.').replace(/\bthis\.m\b/g, 'this').replace(/^\s*(private|public|protected)\s+/gm, '').replace(/\b(private|public|protected)\s+(?=[\w]+[(:=!?<])/g, '').replace(/\s+/g, ' ').trim();
const mem = (file, cname) => {
  const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === cname);
  const out = new Map();
  for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) out.set((ts.isGetAccessor(m) ? 'get ' : ts.isSetAccessor(m) ? 'set ' : '') + m.name.text, norm(m.getText()));
  return out;
};
const before = mem(BACKUP, 'MatchScene');
const after = mem('src/scenes/MatchScene.ts', 'MatchScene');
let bad = 0;
const movedNames = new Set();
for (const cls of CLSS.split(',')) {
  const lvl = mem(`src/scenes/match/tutorial/levels/${cls}.ts`, cls);
  for (const [n, t] of lvl) {
    if (n === 'constructor') continue;
    movedNames.add(n);
    if (before.get(n) !== t) { bad++; console.log('NIVEL DISTINTO', cls, n); }
  }
}
for (const [n, t] of before) { if (movedNames.has(n)) continue; if (after.get(n) !== t) { bad++; console.log('ESCENA DISTINTA', n); } }
if (OLDLVL) {
  const [file, cls] = OLDLVL.split(':');
  const a = mem(file, cls);
  const b = mem(`src/scenes/match/tutorial/levels/${cls}.ts`, cls);
  for (const [n, t] of a) if (n !== 'constructor' && b.get(n) !== t) { bad++; console.log('NIVEL CAMBIÃ“', cls, n); }
}
console.log(bad ? `${bad} diferencias` : 'idÃ©ntico (solo this.m. / this.sf., visibilidad e import)');


