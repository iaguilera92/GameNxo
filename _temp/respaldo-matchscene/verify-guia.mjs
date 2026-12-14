// paso "guía": lo movido al director y a GuideDim idéntico al respaldo (salvo this.m., this.dim., nombres de los reset y visibilidad); resto igual.
import fs from 'node:fs';
import ts from 'typescript';
const ren = { resetPoint: 'resetPointTutorial', resetPointRedo: 'resetPointTutorialRedo', resetMatch: 'resetMatchTutorial', resetMatchUi: 'resetMatchGuideUi' };
const norm = (s) => s.replace(/this\.(m|dim)\./g, 'this.').replace(/\bthis\.m\b/g, 'this').replace(/\bm\.(?=\w)/g, 'this.')
  .replace(/\bthis\.(resetPoint|resetPointRedo|resetMatch|resetMatchUi)\b/g, (a, n) => 'this.' + ren[n])
  .replace(/^\s*(private|public|protected)\s+/gm, '').replace(/\b(private|public|protected)\s+(?=[\w]+[(:=!?<])/g, '').replace(/\s+/g, ' ').trim();
const mem = (file, cname) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === cname); const o = new Map(); for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) { let n = m.name.text; let t = norm(m.getText()); if (ren[n]) { t = t.replace(new RegExp('^' + n + '\\('), ren[n] + '('); n = ren[n]; } o.set((ts.isGetAccessor(m) ? 'get ' : ts.isSetAccessor(m) ? 'set ' : '') + n, t); } return o; };
const before = mem('../_temp/respaldo-matchscene/antes-guia.ts', 'MatchScene');
const after = mem('src/scenes/MatchScene.ts', 'MatchScene');
const dirOld = mem('../_temp/respaldo-matchscene/tutorial-antes-guia/TutorialDirector.ts', 'TutorialDirector');
let bad = 0; const moved = new Set();
for (const [file, cls] of [['src/scenes/match/tutorial/TutorialDirector.ts', 'TutorialDirector'], ['src/scenes/match/tutorial/GuideDim.ts', 'GuideDim']]) {
  for (const [n, t] of mem(file, cls)) {
    if (n === 'constructor') continue;
    if (cls === 'TutorialDirector' && dirOld.has(n)) { if (dirOld.get(n) !== t) { bad++; console.log('DIRECTOR CAMBIÓ', n); } continue; }
    if (n === 'dim') continue;
    moved.add(n);
    if (before.get(n) !== t) { bad++; console.log('MOVIDO DISTINTO', cls, n); }
  }
}
for (const [n, t] of before) { if (moved.has(n)) continue; if (after.get(n) !== t) { bad++; console.log('ESCENA DISTINTA', n); } }
console.log('movidos:', moved.size, bad ? bad + ' diferencias' : 'idéntico');
