#!/usr/bin/env node
/**
 * (D.0.1, docs/ANALISIS-PARTIR-MATCHSCENE.md) TABLA DE DUEÑOS del partido.
 *
 * Con el compilador de TypeScript (AST) lista cada campo de la clase MatchScene y qué métodos y TEMAS lo escriben
 * (`this.x = …`, `+=`, `??=`…, `this.x++`, `--this.x`). También cuenta las escrituras desde los controladores de
 * `src/scenes/match/` (`this.m.x = …` o `m.x = …`). Escribe la tabla en `src/scenes/match/MAPA.md`, entre las marcas
 * GENERADO (lo de fuera no se toca).
 *
 * Uso (desde frontend/):  node tools/match-owners.mjs          -> actualiza MAPA.md
 *                         node tools/match-owners.mjs --json   -> además imprime el resultado en JSON
 * El número de campos con 3+ temas solo debería BAJAR de un paso al siguiente.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENE = path.join(ROOT, 'src/scenes/MatchScene.ts');
const MATCH_DIR = path.join(ROOT, 'src/scenes/match');
const MAPA = path.join(MATCH_DIR, 'MAPA.md');
const BEGIN = '<!-- GENERADO: tabla de dueños (tools/match-owners.mjs). No editar a mano. -->';
const END = '<!-- /GENERADO -->';

/** TEMA de un método por su nombre (o el archivo del controlador). El orden importa: la primera regla que calza gana. */
const THEMES = [
  // las etapas del cuadro (match/frame.ts) son update() partido: mismo tema
  ['escena', /^(constructor|init|preload|create|update|shutdown|stage[A-Z]\w*|fluPause)$/],
  ['tutorial', /^(g[4-9]c?|g9|l[12]|sp|tut)([A-Z_]|$)|^guide|Guide|Tutorial|^coach|^tutMission|^tick(G[4-9]|Scripted|DefSpecial)|^lesson|Lesson|^practic|^feedPractice/],
  ['red-diag', /^(diag|flu)/],
  ['red', /^net|Net(?!Duel)/],
  ['duelo', /duel|Duel/],
  ['2v2', /^(doubles|ally|net2|rival(Actors|Of)|otherRival)|Doubles|Ally/],
  ['combo', /combo|Combo|gesture|Gesture|split|Split/],
  ['poderes', /ulti|Ulti|apoc|Apoc|inferno|Inferno|legend|Legend|hurric|Hurric|meteor|Meteor|slow|Slow|dog|Dog|zone|Zone|resist|Resist|strength|Strength|energy|Energy|sky|Sky|racket|Racket|shadow|Shadow|flash|Flash|dash|Dash|power|Power/],
  ['bot', /^bot|Bot|^brain|^ai[A-Z]/],
  ['saque', /serve|Serve|toss|Toss/],
  ['golpes', /hit|Hit|charge|Charge|lunge|Lunge|lob|Lob|remate|Remate|shot|Shot|swing|Swing|smash|Smash|bounce|Bounce|drop|Drop/],
  ['puntos', /point|Point|score|Score|fault|Fault|rally|Rally|match(End|Over)|finale|Finale/],
  ['ui', /hud|Hud|layout|Layout|ctrl|Ctrl|joy|Joy|btn|Btn|button|Button|dim|Dim|notice|Notice|emote|Emote|surrender|Surrender|ui[A-Z]|Ui/],
  ['camara', /cam|Cam|zoom|Zoom/],
  ['eventos', /^ev[A-Z]|evento|Evento|prueba|Prueba/],
];
export function themeOf(method, file = '') {
  // los controladores de scenes/match/ toman el tema de su carpeta (combo/, net/, tutorial/…)
  if (file) {
    const dir = path.relative(MATCH_DIR, file).split(path.sep)[0];
    if (dir && !dir.endsWith('.ts')) return dir === 'net' && /diag/i.test(path.basename(file)) ? 'red-diag' : dir;
  }
  for (const [t, re] of THEMES) if (re.test(method)) return t;
  return 'otros';
}

const ASSIGN = new Set([
  ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.PercentEqualsToken, ts.SyntaxKind.AsteriskAsteriskEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
  ts.SyntaxKind.BarEqualsToken, ts.SyntaxKind.AmpersandEqualsToken, ts.SyntaxKind.CaretEqualsToken,
  ts.SyntaxKind.LessThanLessThanEqualsToken, ts.SyntaxKind.GreaterThanGreaterThanEqualsToken,
]);
const INCDEC = new Set([ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken]);

const parse = (file) => ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
const memberName = (m) => (m.name && (ts.isIdentifier(m.name) || ts.isPrivateIdentifier(m.name) || ts.isStringLiteral(m.name)) ? m.name.text : ts.isConstructorDeclaration(m) ? 'constructor' : '?');

/** ¿`e` es `this.X` (X campo de la escena)? En los controladores también `this.m.X` y `m.X`. Devuelve X o null. */
function targetField(e, inCtl) {
  while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
  if (!ts.isPropertyAccessExpression(e)) return null;
  const obj = e.expression;
  if (!inCtl && obj.kind === ts.SyntaxKind.ThisKeyword) return e.name.text;
  if (inCtl) {
    if (ts.isIdentifier(obj) && obj.text === 'm') return e.name.text;
    if (ts.isPropertyAccessExpression(obj) && obj.expression.kind === ts.SyntaxKind.ThisKeyword && obj.name.text === 'm') return e.name.text;
  }
  return null;
}

/** recorre los miembros de una clase y anota las escrituras: rec(field, writer, theme) */
function scanClass(cls, file, inCtl, rec) {
  const clsName = cls.name?.text ?? '?';
  for (const m of cls.members) {
    const name = memberName(m);
    const writer = inCtl ? `${clsName}.${name}` : name;
    const theme = themeOf(name, inCtl ? file : '');
    const visit = (n) => {
      if (ts.isBinaryExpression(n) && ASSIGN.has(n.operatorToken.kind)) {
        const f = targetField(n.left, inCtl);
        if (f) rec(f, writer, theme);
      } else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && INCDEC.has(n.operator)) {
        const f = targetField(n.operand, inCtl);
        if (f) rec(f, writer, theme);
      }
      ts.forEachChild(n, visit);
    };
    ts.forEachChild(m, visit);
  }
}

export function collectOwners() {
  const src = parse(SCENE);
  const cls = src.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
  if (!cls) throw new Error('No encontré la clase MatchScene');
  /** campo -> { line, writes, writers: Map<writer, theme> } */
  const fields = new Map();
  for (const m of cls.members) {
    if (!ts.isPropertyDeclaration(m)) continue;
    const name = memberName(m);
    fields.set(name, { name, line: src.getLineAndCharacterOfPosition(m.getStart()).line + 1, writes: 0, writers: new Map() });
  }
  const rec = (f, writer, theme) => {
    const e = fields.get(f);
    if (!e) return; // escritura a algo que no es un campo (un getter, un método…)
    e.writes++;
    e.writers.set(writer, theme);
  };
  scanClass(cls, SCENE, false, rec);
  // controladores ya separados
  if (fs.existsSync(MATCH_DIR)) {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name)) : x.name.endsWith('.ts') ? [path.join(d, x.name)] : []));
    for (const f of walk(MATCH_DIR)) {
      const s = parse(f);
      for (const st of s.statements) if (ts.isClassDeclaration(st)) scanClass(st, f, true, rec);
    }
  }
  return [...fields.values()].map((e) => ({
    name: e.name,
    line: e.line,
    writes: e.writes,
    themes: [...new Set(e.writers.values())].sort(),
    writers: [...e.writers.keys()],
  }));
}

function table(rows) {
  const hot = rows.filter((r) => r.themes.length >= 3);
  const none = rows.filter((r) => r.writes === 0);
  const sorted = [...rows].sort((a, b) => b.themes.length - a.themes.length || b.writes - a.writes || a.name.localeCompare(b.name));
  const out = [
    BEGIN,
    '',
    `Medido: ${new Date().toISOString().slice(0, 10)} · campos: **${rows.length}** · con 3+ temas (puntos calientes): **${hot.length}** · sin escrituras (solo se leen o se inicializan): ${none.length}`,
    '',
    '| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |',
    '|---|---|---|---|---|',
  ];
  for (const r of sorted) {
    if (!r.writes) continue;
    const w = r.writers.slice(0, 6).join(', ') + (r.writers.length > 6 ? ` … (+${r.writers.length - 6})` : '');
    out.push(`| \`${r.name}\` | ${r.line} | ${r.writes} | ${r.themes.length >= 3 ? '**' : ''}${r.themes.join(', ')}${r.themes.length >= 3 ? '**' : ''} | ${w} |`);
  }
  out.push('', `Campos sin escrituras fuera de su declaración: ${none.map((r) => `\`${r.name}\``).join(', ') || 'ninguno'}`, '', END);
  return { text: out.join('\n'), hot: hot.length };
}

function main() {
  const rows = collectOwners();
  const { text, hot } = table(rows);
  if (!fs.existsSync(MAPA)) {
    console.error(`No existe ${path.relative(ROOT, MAPA)}: créalo con la plantilla (E.1) y sus marcas GENERADO.`);
    process.exit(1);
  }
  const md = fs.readFileSync(MAPA, 'utf8');
  const a = md.indexOf(BEGIN);
  const b = md.indexOf(END);
  if (a < 0 || b < a) {
    console.error(`MAPA.md sin las marcas GENERADO (${BEGIN} … ${END}).`);
    process.exit(1);
  }
  fs.writeFileSync(MAPA, md.slice(0, a) + text + md.slice(b + END.length));
  console.log(`match-owners: ${rows.length} campos, ${hot} con 3+ temas. MAPA.md actualizado.`);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
