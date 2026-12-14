// paso "intros": LevelIntros y director.resetPointRest idénticos al respaldo; las let de módulo -> tutFlags; resto de la escena igual.
import fs from 'node:fs';
import ts from 'typescript';
const norm = (s) => s.replace(/\btutSkipToCombo\b/g, 'tutFlags.skipToCombo').replace(/\btutRivalComboTest\b/g, 'tutFlags.rivalComboTest')
  .replace(/this\.m\./g, 'this.').replace(/\bthis\.m\b/g, 'this').replace(/\bthis\.resetPointRest\b/g, 'this.resetPointTutorialRest')
  .replace(/^\s*(private|public|protected)\s+/gm, '').replace(/\b(private|public|protected)\s+(?=[\w]+[(:=!?<])/g, '').replace(/\s+/g, ' ').trim();
const mem = (file, cname) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === cname); const o = new Map(); for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) { let n = m.name.text; let t = norm(m.getText()); if (n === 'resetPointRest') { n = 'resetPointTutorialRest'; t = t.replace(/^resetPointRest\(/, 'resetPointTutorialRest('); } o.set((ts.isGetAccessor(m) ? 'get ' : ts.isSetAccessor(m) ? 'set ' : '') + n, t); } return o; };
const before = mem('../_temp/respaldo-matchscene/antes-intros.ts', 'MatchScene');
const after = mem('src/scenes/MatchScene.ts', 'MatchScene');
const li = mem('src/scenes/match/tutorial/LevelIntros.ts', 'LevelIntros');
const dir = mem('src/scenes/match/tutorial/TutorialDirector.ts', 'TutorialDirector');
const dirOld = mem('../_temp/respaldo-matchscene/tutorial-antes-intros/TutorialDirector.ts', 'TutorialDirector');
let bad = 0; const moved = new Set();
for (const [n, t] of li) { if (n === 'constructor') continue; moved.add(n); if (before.get(n) !== t) { bad++; console.log('LevelIntros DISTINTO', n); } }
for (const [n, t] of dir) { if (dirOld.has(n)) { if (dirOld.get(n) !== t) { bad++; console.log('DIRECTOR CAMBIÓ', n); } continue; } moved.add(n); if (before.get(n) !== t) { bad++; console.log('DIRECTOR DISTINTO', n); } }
for (const [n, t] of before) { if (moved.has(n)) continue; if (after.get(n) !== t) { bad++; console.log('ESCENA DISTINTA', n); } }
for (const n of after.keys()) if (!before.has(n) && n !== 'levelIntros') { bad++; console.log('NUEVO EN LA ESCENA', n); }
// fuera de la clase: solo se quitaron las dos let (y imports)
const top = (file) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); return s.statements.filter((x) => !ts.isImportDeclaration(x) && !ts.isClassDeclaration(x)).map((x) => x.getText().replace(/\s+/g, ' ')); };
const tb = top('../_temp/respaldo-matchscene/antes-intros.ts').filter((x) => !/^let tut(SkipToCombo|RivalComboTest)\b/.test(x));
const ta = top('src/scenes/MatchScene.ts');
if (tb.join('\n') !== ta.join('\n')) { bad++; console.log('MÓDULO DISTINTO'); }
console.log('movidos:', [...moved].join(', '), '·', bad ? bad + ' diferencias' : 'idéntico');
