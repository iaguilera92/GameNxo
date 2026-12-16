#!/usr/bin/env node
/**
 * (D.0.2, docs/ANALISIS-PARTIR-MATCHSCENE.md) COMPROBACIÓN del partido partido en archivos. Se corre al cerrar cada paso;
 * tiene que terminar con 0 errores.
 *
 * Errores:
 *   - un archivo de src/scenes/match/ pasa de 1.500 líneas;
 *   - un .ts de src/scenes/match/ no tiene la cabecera (E.2: TEMA, NO HACE, ESTADO PROPIO, ESCRIBE COMPARTIDO, LEE, CASOS);
 *   - falta src/scenes/match/MAPA.md o sus marcas GENERADO;
 *   - (paso 6, B) un nombre del tutorial (g4…, g9c…, l1/l2…, sp…, guide…) en MatchScene.ts fuera de TUT_EXCEPTIONS (cada una con su motivo);
 *   - MatchScene.ts gana un miembro (campo, método, get/set; crear un controlador `readonly x = new XCtl(this)` no cuenta), un reenvío o líneas de código respecto a la base (solo puede bajar);
 *   - SUBIÓ el número de escrituras directas de interfaz (setAlpha / setVisible / setHidden sobre hud, joystick y botones, y
 *     `depthBoost =`) en MatchScene.ts + src/scenes/match/. Si baja, se guarda el nuevo mínimo (solo puede bajar).
 * Avisos (no cortan):
 *   - net/protocol.ts cambió desde la última vez (un paso de refactor no lo toca);
 *   - nombres del tutorial (g4…, g9c…, l1/l2…, sp…, guide…) fuera de src/scenes/match/tutorial/ (sin contar constants.ts / types.ts).
 *
 * Uso (desde frontend/):  node tools/check-match.mjs     ·  --reset  guarda los números de hoy como base (solo con permiso)
 * La base vive en tools/check-match.baseline.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENE = path.join(ROOT, 'src/scenes/MatchScene.ts');
const MATCH_DIR = path.join(ROOT, 'src/scenes/match');
const PROTOCOL = path.join(ROOT, 'src/net/protocol.ts');
const BASE = path.join(ROOT, 'tools/check-match.baseline.json');
const MAX_LINES = 1500;
const HEADER = ['TEMA:', 'NO HACE:', 'ESTADO PROPIO', 'ESCRIBE COMPARTIDO', 'LEE:', 'CASOS:'];
const UI_OBJ = '(?:hud|joy|dashBtn|smashBtn|serveNormalBtn|serveSpinBtn|surrenderBtn|autoBtn|skinBtn|emotes|comboHud|controlsBackdrop|guideUiDim)';
const UI_WRITE = new RegExp(`\\b${UI_OBJ}\\??\\.(?:setAlpha|setVisible|setHidden)\\(|\\bdepthBoost\\s*=(?!=)`, 'g');
const TUT_NAME = /\b(?:g[4-9]c?|l[12]|sp)[A-Z]\w*|\bguide[A-Z]\w*/g;

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)])) : []);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // sin comentarios (para contar código)

const errors = [];
const warns = [];
const files = walk(MATCH_DIR);
const tsFiles = files.filter((f) => f.endsWith('.ts'));

// 1) tamaños y cabeceras
for (const f of files) {
  const n = fs.readFileSync(f, 'utf8').split('\n').length;
  if (n > MAX_LINES) errors.push(`${rel(f)}: ${n} líneas (máximo ${MAX_LINES}). Pártelo por tema.`);
}
for (const f of tsFiles) {
  const head = fs.readFileSync(f, 'utf8').slice(0, 2500);
  const miss = HEADER.filter((h) => !head.includes(h));
  if (miss.length) errors.push(`${rel(f)}: falta la cabecera (E.2): ${miss.join(', ')}`);
}
const mapa = path.join(MATCH_DIR, 'MAPA.md');
if (!fs.existsSync(mapa)) errors.push('falta src/scenes/match/MAPA.md');
else if (!fs.readFileSync(mapa, 'utf8').includes('<!-- /GENERADO -->')) errors.push('MAPA.md sin sus marcas GENERADO');

// 2) escrituras directas de interfaz
const count = (f) => (strip(fs.readFileSync(f, 'utf8')).match(UI_WRITE) ?? []).length;
const perFile = [SCENE, ...tsFiles].map((f) => [rel(f), count(f)]).filter(([, n]) => n > 0);
const uiWrites = perFile.reduce((s, [, n]) => s + n, 0);
const protoSha = fs.existsSync(PROTOCOL) ? crypto.createHash('sha1').update(fs.readFileSync(PROTOCOL)).digest('hex') : '';
const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null;
const save = (b) => fs.writeFileSync(BASE, JSON.stringify(b, null, 2) + '\n');
if (!base || process.argv.includes('--reset')) {
  save({ uiWrites, protocolSha1: protoSha, at: new Date().toISOString() });
  console.log(`check-match: base guardada (escrituras de interfaz: ${uiWrites}).`);
} else {
  if (uiWrites > base.uiWrites) {
    errors.push(`escrituras directas de interfaz: ${uiWrites} (antes ${base.uiWrites}). Una nueva debe ir por el árbitro de interfaz (C.6), no directo.`);
  } else if (uiWrites < base.uiWrites) {
    save({ ...base, uiWrites, at: new Date().toISOString() });
    console.log(`check-match: escrituras de interfaz bajaron ${base.uiWrites} -> ${uiWrites} (nuevo mínimo guardado).`);
  }
  if (base.protocolSha1 && protoSha !== base.protocolSha1) {
    warns.push('net/protocol.ts cambió desde la base: un paso de refactor no debe tocarlo (si fue un cambio de juego a propósito, --reset).');
  }
}

// 3) nombres del tutorial fuera de tutorial/ (aviso)
for (const f of tsFiles) {
  const r = rel(f);
  if (r.includes('/match/tutorial/') || /\/match\/(constants|types)\.ts$/.test(r)) continue;
  const hits = [...new Set(strip(fs.readFileSync(f, 'utf8')).match(TUT_NAME) ?? [])];
  if (hits.length) warns.push(`${r}: nombres del tutorial fuera de tutorial/: ${hits.slice(0, 8).join(', ')}${hits.length > 8 ? '…' : ''}`);
}

// 4) (paso 6, B) MatchScene.ts ya no le pregunta al tutorial por nombre: lo hace por los ganchos (this.tut.*, match/tutorial/TutorialHooks.ts).
// Un nombre del tutorial en la escena es ERROR, salvo los de esta lista (cada uno con su motivo). Para sacar uno: un gancho nuevo.
const TUT_EXCEPTIONS = {
  // (cambio 976) las 9 lecturas que podían traer un valor viejo ya van por ganchos: director.resetMatch() las limpia en cada partido
  // la escena
  guideServeLesson: 'lecciones del saque: las usa el saque del partido (decisión del usuario, parte A de la guía)',
  guideMission: 'tutMission: las misiones del tutorial corren también sin guía (tutoriales por nivel); va directo al director',
  // dibujo y medidas de la guía que siguen en la escena (los usan los niveles por m.*; el partido solo lee guideDim?.visible y guideServiceLine)
  guideClock: 'reloj de la guía (niveles)', guideText: 'texto de la guía (niveles)', guideZone: 'zona de la guía (niveles)',
  guideDim: 'oscurecido de la guía: el partido mira si está a la vista', guideZonePts: 'zona (niveles)', guideHand: 'mano (niveles)',
  guideTapBox: 'toque (niveles)', guideNotice: 'aviso (niveles)', guideCheckObjs: 'marcas (niveles)', guideZoneSuccess: 'zona (niveles)',
guideFooterDim: 'oscurecido del pie (GuideDim)', guideZonePoints: 'zona (niveles)',
  guideZoneRect: 'zona (niveles)', guideCheck: 'marca (niveles)', guideSnapToBall: 'acomoda al jugador (niveles)',
  guideTargetY: 'a dónde saca el rival en los niveles 1 y 2', guideServiceLine: 'línea de saque (niveles y el partido)',
};
{
  const ts = (await import('typescript')).default;
  const src = ts.createSourceFile(SCENE, fs.readFileSync(SCENE, 'utf8'), ts.ScriptTarget.Latest, true);
  const ID = /^(?:(?:g[4-9]c?|l[12]|sp)[A-Z]\w*|guide[A-Z]\w*)$/;
  const found = new Map();
  const v = (n) => { if (ts.isIdentifier(n) && ID.test(n.text)) { const k = n.text; found.set(k, (found.get(k) ?? 0) + 1); } ts.forEachChild(n, v); };
  v(src);
  const bad = [...found.keys()].filter((k) => !(k in TUT_EXCEPTIONS));
  if (bad.length) errors.push(`MatchScene.ts: nombres del tutorial fuera de la lista de excepciones: ${bad.join(', ')}. Pregúntalo con un gancho (this.tut.*).`);
  const refs = [...found.values()].reduce((a, b) => a + b, 0);
  console.log(`check-match: nombres del tutorial en MatchScene.ts: ${refs} (${found.size} nombres, todos en la lista de excepciones: ${!bad.length ? 'sí' : 'no'})`);
}
// 5) MatchScene.ts no crece (AGENTS.md, "Estructura del partido"): ni miembros nuevos (campos, métodos, get/set), ni reenvíos,
// ni más líneas de código. La lista y el número de líneas viven en la base y solo pueden BAJAR (se guardan solos al bajar).
{
  const ts = (await import('typescript')).default;
  const text = fs.readFileSync(SCENE, 'utf8');
  const src = ts.createSourceFile(SCENE, text, ts.ScriptTarget.Latest, true);
  const cls = src.statements.find((s) => ts.isClassDeclaration(s) && s.name?.text === 'MatchScene');
  const members = [];
  const forwarders = [];
  for (const m of cls?.members ?? []) {
    if (!m.name || ts.isConstructorDeclaration(m)) continue;
    const name = m.name.getText();
    // crear y conectar un controlador (readonly x = new XCtl(this)) es justo lo que hace la escena: no cuenta como miembro nuevo
    if (ts.isPropertyDeclaration(m) && m.initializer && ts.isNewExpression(m.initializer) && m.initializer.arguments?.length === 1 && m.initializer.arguments[0].kind === ts.SyntaxKind.ThisKeyword) continue;
    if (!members.includes(name)) members.push(name);
    // reenvío: un método cuyo cuerpo es solo llamar a this.<controlador>.<método>(…)
    // init / preload / create / update los llama Phaser: en la escena solo llaman a su controlador (no son reenvíos)
    if (ts.isMethodDeclaration(m) && ['init', 'preload', 'create', 'update'].includes(name)) continue;
    if ((ts.isMethodDeclaration(m) || ts.isGetAccessor(m)) && m.body?.statements.length === 1) {
      const st = m.body.statements[0];
      const e = ts.isReturnStatement(st) ? st.expression : ts.isExpressionStatement(st) ? st.expression : null;
      const callee = e && ts.isCallExpression(e) ? e.expression : e;
      if (callee && ts.isPropertyAccessExpression(callee) && ts.isPropertyAccessExpression(callee.expression) && callee.expression.expression.kind === ts.SyntaxKind.ThisKeyword) forwarders.push(name);
    }
  }
  const codeLines = strip(text).split('\n').filter((l) => l.trim()).length;
  const b = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
  if (!b.sceneMembers || process.argv.includes('--reset')) {
    save({ ...b, sceneMembers: members.slice().sort(), sceneForwarders: forwarders.slice().sort(), sceneCodeLines: codeLines, at: new Date().toISOString() });
    console.log(`check-match: base de MatchScene.ts guardada (${members.length} miembros, ${forwarders.length} reenvíos, ${codeLines} líneas de código).`);
  } else {
    const known = new Set(b.sceneMembers);
    const added = members.filter((n) => !known.has(n));
    if (added.length) errors.push(`MatchScene.ts: miembros NUEVOS en la escena: ${added.join(', ')}. Un campo va privado en su controlador (getter + métodos); la lógica, en su archivo de match/<carpeta>/.`);
    const oldFw = new Set(b.sceneForwarders ?? []);
    const newFw = forwarders.filter((n) => !oldFw.has(n));
    if (newFw.length) errors.push(`MatchScene.ts: reenvíos nuevos: ${newFw.join(', ')}. Llama directo this.m.<controlador>.<método>().`);
    if (codeLines > b.sceneCodeLines) errors.push(`MatchScene.ts: ${codeLines} líneas de código (antes ${b.sceneCodeLines}). La escena no crece: lo nuevo va en su controlador.`);
    const gone = b.sceneMembers.filter((n) => !members.includes(n));
    const fwGone = (b.sceneForwarders ?? []).filter((n) => !forwarders.includes(n));
    if (!added.length && !newFw.length && codeLines <= b.sceneCodeLines && (gone.length || fwGone.length || codeLines < b.sceneCodeLines)) {
      save({ ...b, sceneMembers: members.slice().sort(), sceneForwarders: forwarders.slice().sort(), sceneCodeLines: codeLines, at: new Date().toISOString() });
      console.log(`check-match: MatchScene.ts bajó (${b.sceneCodeLines} -> ${codeLines} líneas de código, ${gone.length} miembros menos): nuevo mínimo guardado.`);
    }
  }
  console.log(`check-match: MatchScene.ts: ${members.length} miembros, ${forwarders.length} reenvíos, ${codeLines} líneas de código`);
}
console.log(`check-match: ${tsFiles.length} archivo(s) .ts en scenes/match · escrituras de interfaz: ${uiWrites} (${perFile.map(([f, n]) => `${f.replace('src/scenes/', '')} ${n}`).join(', ')})`);
for (const w of warns) console.log(`  AVISO  ${w}`);
for (const e of errors) console.log(`  ERROR  ${e}`);
console.log(errors.length ? `check-match: ${errors.length} error(es).` : 'check-match: 0 errores.');
process.exit(errors.length ? 1 : 0);
