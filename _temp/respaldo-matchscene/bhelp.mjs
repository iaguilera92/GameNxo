// ayuda para los grupos B: reemplazos exactos (una sola vez) y ganchos nuevos (interfaz, NO_TUTORIAL y director)
import fs from 'node:fs';
export const SCENE = 'src/scenes/MatchScene.ts';
export const HOOKS = 'src/scenes/match/tutorial/TutorialHooks.ts';
export const DIR = 'src/scenes/match/tutorial/TutorialDirector.ts';
export function ed(file, pairs) {
  let t = fs.readFileSync(file, 'utf8');
  for (const [a, b] of pairs) {
    const n = t.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} veces: ${a.slice(0, 120)}`);
    t = t.replace(a, () => b);
  }
  fs.writeFileSync(file, t);
}
// hooks: [{ sig: 'name(args): T', doc: '...', neutral: '() => false', impl: 'name(args) {\n    ...\n  }' }]
export function addHooks(group, hooks) {
  let h = fs.readFileSync(HOOKS, 'utf8');
  const iEnd = h.search(/\n}\n+\/\*\* Partido sin guía/);
  if (iEnd < 0) throw new Error('interfaz');
  h = h.slice(0, iEnd) + `\n  // --- (${group})` + hooks.map((k) => `\n  /** ${k.doc} */\n  ${k.sig};`).join('') + h.slice(iEnd);
  const nEnd = h.lastIndexOf('\n};');
  h = h.slice(0, nEnd) + hooks.map((k) => `\n  ${k.sig.match(/^\w+/)[0]}: ${k.neutral},`).join('') + h.slice(nEnd);
  fs.writeFileSync(HOOKS, h);
  let d = fs.readFileSync(DIR, 'utf8');
  const dEnd = d.lastIndexOf('\n}');
  d = d.slice(0, dEnd) + `\n  // --- ganchos (${group}): cada uno es la condición o el bloque de antes de la escena, tal cual` + hooks.map((k) => '\n  ' + k.impl).join('') + d.slice(dEnd);
  fs.writeFileSync(DIR, d);
}
