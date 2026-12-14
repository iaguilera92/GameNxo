import fs from 'node:fs';
import ts from 'typescript';
const norm = (s) => s.replace(/this\.(m|sf|l6|l8|gs)\./g, 'this.').replace(/\bthis\.m\b/g, 'this').replace(/^\s*(private|public|protected)\s+/gm, '').replace(/\b(private|public|protected)\s+(?=[\w]+[(:=!?<])/g, '').replace(/\s+/g, ' ').trim();
const mem = (file, cname) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === cname); const o = new Map(); for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) o.set(m.name.text, norm(m.getText())); return o; };
const before = mem('../_temp/respaldo-matchscene/antes-L9.ts', 'MatchScene');
let bad = 0;
const moved = { L8: ['g8PausedPlayerSprites', 'g8PausedRivalSprites', 'g8FreezeActor'], Scripted: ['spForceSpecial'], GuideShared: ['guideBotSmash'] };
for (const cls of ['L5', 'L7', 'L8', 'Scripted', 'GuideShared', 'L1', 'L2', 'L4', 'L6', 'SmashFlow']) {
  const a = mem(`../_temp/respaldo-matchscene/tutorial-antes-L9/levels/${cls}.ts`, cls);
  const b = mem(`src/scenes/match/tutorial/levels/${cls}.ts`, cls);
  for (const [n, t] of a) if (b.get(n) !== t) { bad++; console.log('CAMBIÓ', cls, n); }
  for (const n of moved[cls] ?? []) if (b.get(n) !== before.get(n)) { bad++; console.log('MOVIDO DISTINTO', cls, n); }
  for (const n of b.keys()) if (!a.has(n) && !(moved[cls] ?? []).includes(n)) { bad++; console.log('NUEVO', cls, n); }
}
console.log(bad ? bad + ' diferencias' : 'idéntico');
