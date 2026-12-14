// para cada miembro de los grupos de nivel: quién lo usa, por nivel. desde frontend/
import fs from 'node:fs';
import { createRequire } from 'node:module';
const ts = createRequire(process.cwd() + '/package.json')('typescript');
const L1 = /^(guideMove|guideReadyAt|l1[A-Z]\w*|guideRally|guideRallyZone|guideBotFrozen|guideBotServeFrozen|guideBotPose|guideServeLesson|guideFeed|guideHits|guideDirectReturn|guideBotSmash)$/;
const L2 = /^(l2[A-Z]\w*|level2PauseArmed|guidePracticeStep|guidePracticeCount|practicingReturns|practiceChargeLimit|feedPracticeReturn)$/;
const SP = /^(sp[A-Z]\w*|tickScripted|tickDefSpecial)$/;
const lev = (n) => (/^(g7|tickG7)/.test(n) ? 'L7' : /^(g8|tickG8)/.test(n) ? 'L8' : /^(g9|tickG9)/.test(n) ? 'L9' : L1.test(n) ? 'L1' : L2.test(n) ? 'L2' : SP.test(n) ? 'SP' : /^(g4)/.test(n) ? 'L4' : /^(g5)/.test(n) ? 'L5' : /^(g6)/.test(n) ? 'L6' : 'partido');
const f = 'src/scenes/MatchScene.ts';
const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const nm = (m) => (m.name && ts.isIdentifier(m.name) ? m.name.text : '?');
const names = new Set(c.members.map(nm));
const want = process.argv[2]; // L7 | L8 | L1 | L2 | SP
const uses = new Map();
const add = (x, who) => { if (!uses.has(x)) uses.set(x, new Map()); const u = uses.get(x); if (!u.has(who.lv)) u.set(who.lv, new Set()); u.get(who.lv).add(who.n); };
for (const m of c.members) {
  const o = nm(m);
  const v = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword && lev(n.name.text) === want && lev(o) !== want) add(n.name.text, { lv: lev(o), n: o });
    ts.forEachChild(n, v);
  };
  ts.forEachChild(m, v);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : x.name.endsWith('.ts') ? [d + '/' + x.name] : []));
for (const file of walk('src/scenes/match')) {
  const t = fs.readFileSync(file, 'utf8');
  const who = file.split('/').pop().replace('.ts', '');
  for (const mm of t.matchAll(/\bm\.(\w+)/g)) if (names.has(mm[1]) && lev(mm[1]) === want) add(mm[1], { lv: who, n: who });
}
for (const n of [...names].filter((n) => lev(n) === want)) {
  const u = uses.get(n);
  const lvls = u ? [...u.keys()] : [];
  const other = lvls.filter((l) => l !== 'partido' && l !== 'TutorialDirector' && !/^(L\d|SmashFlow|NetDiag|frame|TutorialHooks)$/.test(l) ? false : l !== 'partido' && l !== 'TutorialDirector');
  console.log(n.padEnd(22), other.length ? 'COMPARTIDO ' + other.join(',') : '', u ? [...u].map(([l, set]) => `${l}:${[...set].slice(0, 4).join('/')}`).join(' ') : '(solo el nivel)');
}
