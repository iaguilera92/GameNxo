// qué miembros de la escena cambiaron o desaparecieron respecto de un respaldo. node _diff.mjs <respaldo>
import fs from 'node:fs';
import ts from 'typescript';
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const mem = (file) => { const s = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene'); const o = new Map(); for (const m of c.members) if (m.name && ts.isIdentifier(m.name)) { const k = (ts.isGetAccessor(m) ? 'get ' : ts.isSetAccessor(m) ? 'set ' : '') + m.name.text; o.set(k, norm(m.getText())); } return o; };
const a = mem(process.argv[2]), b = mem('src/scenes/MatchScene.ts');
const changed = [], gone = [], added = [];
for (const [k, v] of a) { if (!b.has(k)) gone.push(k); else if (b.get(k) !== v) changed.push(k); }
for (const k of b.keys()) if (!a.has(k)) added.push(k);
console.log('cambiados:', changed.join(', ')); console.log('borrados:', gone.join(', ')); console.log('nuevos:', added.join(', '));
