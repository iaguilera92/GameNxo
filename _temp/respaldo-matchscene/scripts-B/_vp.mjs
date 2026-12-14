// verificación por AST de un poder movido: node _vp.mjs <respaldo escena> <archivo clase> <Clase>
import fs from 'node:fs';
import ts from 'typescript';
const [, , BACK, FILE, CLS] = process.argv;
const norm = (s) => s.replace(/this\.m\.(defDimCtl|powerLift|apocCtl|legendCtl|ultiCine|infernoCtl|ultiCtl|skyCtl)\./g, 'this.').replace(/this\.m\./g, 'this.').replace(/\bthis\.m\b/g, 'this').replace(/^\s*(private|public|protected)\s+/gm, '').replace(/\b(private|public|protected)\s+(?=[\w]+[(:=!?<])/g, '').replace(/\s+/g, ' ').trim();
const mem = (file, cname) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === cname); const o = new Map(); for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) o.set((ts.isGetAccessor(m) ? 'get ' : ts.isSetAccessor(m) ? 'set ' : '') + m.name.text, norm(m.getText())); return o; };
const before = mem(BACK, 'MatchScene'), after = mem('src/scenes/MatchScene.ts', 'MatchScene'), moved = mem(FILE, CLS);
let bad = 0; const names = new Set();
for (const [n, t] of moved) { if (n === 'constructor') continue; names.add(n); if (before.get(n) !== t) { bad++; console.log('MOVIDO DISTINTO', n); } }
const changed = [];
for (const [n, t] of before) { if (names.has(n)) continue; if (after.get(n) !== t) changed.push(n); }
const added = [...after.keys()].filter((k) => !before.has(k));
console.log('movidos', names.size, '· escena cambiada:', changed.join(', ') || '-', '· nuevos en la escena:', added.join(', '));
console.log(bad ? bad + ' diferencias' : 'idéntico');


