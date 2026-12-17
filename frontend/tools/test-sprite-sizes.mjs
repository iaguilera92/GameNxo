// Pruebas de TAMAÑO de los sprites en el partido, de jugador (espaldas) y rival (de frente). Uso, desde frontend/:
//   npx tsx tools/test-sprite-sizes.mjs            (necesita Python con Pillow: tools/measure-sprites.py)
//   npx tsx tools/test-sprite-sizes.mjs --detalle  (imprime la medida de cada clip, no solo los fallos)
//   npx tsx tools/test-sprite-sizes.mjs --sabotaje=mat-front:run:1.4   (comprobación de las pruebas: agranda ese clip un 40 % y DEBE fallar)
//
// Mide la silueta visible (alfa) de cada cuadro de las tiras que usa el juego y la pasa a "unidades de cancha" con la misma
// cuenta que NxoActor.fitTo / clipSize: (CHAR_UNITS_H / standHeight) × scale del clip × PACK_SIZE × matchSpriteCorrection(hoja, clip).
// 150 unidades = el personaje de pie. Se importa matchSpriteCorrection del propio juego (src/characters/sheets.ts).
//
// 5 pruebas por personaje (cada una mira jugador Y rival):
//   1 REPOSO        el alto del idle es parecido al de los demás de su vista (Gus: ×1,16 a propósito, BODY_SCALE).
//   2 JUGADOR=RIVAL el alto del idle de espaldas y el de frente se parecen.
//   3 CARRERA       la carrera mide como el reposo y no "late" de un cuadro a otro.
//   4 PASOS         walk, walk-short, walk-intro, runstop y brake-turn miden como el reposo.
//   5 PIES          los pies no se hunden bajo el ancla en ningún cuadro (idle, carrera y pasos); idle y walk-intro tampoco flotan.
//                   (run, walk, walk-short, runstop y brake-turn pueden despegar los pies: son pasos con salto o zancadas.)
// Límites: la silueta incluye la raqueta y el pelo, y el reposo es una guardia agachada: por eso los márgenes son amplios y miran
// la MEDIANA de los cuadros. Sirve para cazar tamaños claramente mal (20 % o más), no diferencias de unos píxeles.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHEET_IDS, matchSpriteCorrection } from '../src/characters/sheets.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DETAIL = process.argv.includes('--detalle');
const SAB = process.argv.find((a) => a.startsWith('--sabotaje='))?.slice('--sabotaje='.length).split(':'); // [hoja, clip, factor]
const UNITS = 150; // CHAR_UNITS_H
/** objects/NxoActor.ts PACK_SIZE (por pack del juego; aquí por hoja). Si cambia allí, cambiarlo aquí. */
const PACK_SIZE = { 'isa-front': 1.14, 'flo-front': 1.12 };
const MOVES = ['idle', 'run', 'runstop', 'brake-turn', 'walk', 'walk-short', 'walk-intro', 'dash'];
const STEPS = ['walk', 'walk-short', 'walk-intro', 'runstop', 'brake-turn'];
const FEET = ['idle', 'run', 'walk', 'walk-short', 'walk-intro', 'runstop', 'brake-turn'];
const GUS_BODY = 1.16; // Gus es grande a propósito (sheets.ts BODY_SCALE)

const baseIds = SHEET_IDS.filter((id) => !id.endsWith('-front'));
const clipsOf = new Map(); // hoja -> clip -> { json, info, scale }
const jobs = [];
for (const sheet of SHEET_IDS) {
  const byClip = new Map();
  for (const kind of ['sprites', 'move', 'extra']) {
    const p = join(ROOT, 'src', 'characters', `${sheet}-${kind}.json`);
    if (!existsSync(p)) continue;
    const json = JSON.parse(readFileSync(p, 'utf8'));
    for (const [clip, info] of Object.entries(json.animations ?? {})) {
      if (!MOVES.includes(clip) || byClip.has(clip)) continue;
      const cell = info.cell ?? json.cell;
      const origin = info.origin ?? json.origin;
      const sabotage = SAB && SAB[0] === sheet && SAB[1] === clip ? Number(SAB[2]) : 1;
      const scale = (UNITS / json.standHeight) * (info.scale ?? 1) * (PACK_SIZE[sheet] ?? 1) * matchSpriteCorrection(sheet, info.file) * sabotage;
      byClip.set(clip, { json, info, cell, origin, scale });
      jobs.push({ key: `${sheet}/${clip}`, path: join(ROOT, 'public', 'assets', 'characters', `${sheet}-v2`, info.file), frames: info.frames, cw: cell.w, ch: cell.h });
    }
  }
  clipsOf.set(sheet, byClip);
}

const tmpIn = join(tmpdir(), `sprites-in-${process.pid}.json`);
const tmpOut = join(tmpdir(), `sprites-out-${process.pid}.json`);
writeFileSync(tmpIn, JSON.stringify(jobs));
execFileSync('python', [join(ROOT, 'tools', 'measure-sprites.py'), tmpIn, tmpOut], { stdio: 'inherit' });
const measured = JSON.parse(readFileSync(tmpOut, 'utf8'));

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
/** estadísticas de un clip en unidades de cancha; null si no existe o no se pudo medir */
function stats(sheet, clip) {
  const c = clipsOf.get(sheet)?.get(clip);
  const m = measured[`${sheet}/${clip}`];
  if (!c || !m || m.error) return null;
  const fr = m.frames.filter(Boolean);
  if (!fr.length) return null;
  const hs = fr.map((f) => (f.bottom - f.top) * c.scale);
  const feet = fr.map((f) => (f.bottom - c.origin.y * c.cell.h) * c.scale); // + = bajo la ancla (hundido), - = sobre ella (flota)
  const med = median(hs);
  let step = 0;
  for (let i = 0; i < hs.length; i++) step = Math.max(step, Math.abs(hs[(i + 1) % hs.length] - hs[i]) / med);
  return { med, min: Math.min(...hs), max: Math.max(...hs), step, feetMed: median(feet), feetMax: Math.max(...feet), feetMin: Math.min(...feet), feetRange: Math.max(...feet) - Math.min(...feet), empty: m.frames.length - fr.length };
}
const S = new Map();
for (const sheet of SHEET_IDS) for (const clip of MOVES) S.set(`${sheet}/${clip}`, stats(sheet, clip));
const idleH = (sheet) => S.get(`${sheet}/idle`)?.med ?? NaN;
// referencia por vista: mediana del reposo de los demás (sin Gus, que es ×1,16 a propósito)
const refOf = (front) => median(baseIds.filter((id) => id !== 'gus').map((id) => idleH(front ? `${id}-front` : id)));
const REF = { back: refOf(false), front: refOf(true) };

const f1 = (n) => (Number.isFinite(n) ? n.toFixed(1) : '-');
const f2 = (n) => (Number.isFinite(n) ? n.toFixed(2) : '-');
const inRange = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
let failed = 0;
const rows = [];
for (const id of baseIds) {
  const views = [['jugador', id], ['rival', `${id}-front`]];
  const t = [[], [], [], [], []]; // fallos de cada prueba
  const note = [];
  // 1 REPOSO
  for (const [label, sheet] of views) {
    const ref = (label === 'rival' ? REF.front : REF.back) * (id === 'gus' ? GUS_BODY : 1);
    const r = idleH(sheet) / ref;
    if (!inRange(r, 0.85, 1.15)) t[0].push(`${label}: idle ${f1(idleH(sheet))} u = ${f2(r)}× de lo esperado (${f1(ref)})`);
    note.push(`${label} idle ${f1(idleH(sheet))}u`);
  }
  // 2 JUGADOR = RIVAL
  {
    const r = idleH(id) / idleH(`${id}-front`);
    if (!inRange(r, 0.85, 1.15)) t[1].push(`jugador/rival = ${f2(r)} (${f1(idleH(id))} vs ${f1(idleH(`${id}-front`))} u)`);
  }
  for (const [label, sheet] of views) {
    const idle = idleH(sheet);
    // 3 CARRERA
    const run = S.get(`${sheet}/run`);
    if (!run) t[2].push(`${label}: no hay clip run`);
    else {
      const r = run.med / idle;
      if (!inRange(r, 0.85, 1.2)) t[2].push(`${label}: run mide ${f2(r)}× el reposo`);
      if (run.step > 0.18) t[2].push(`${label}: run salta ${f2(run.step)} de su alto entre dos cuadros`);
      if (run.max / run.min > 1.3) t[2].push(`${label}: run varía ${f2(run.max / run.min)}× entre su cuadro más alto y el más bajo`);
    }
    // 4 PASOS
    for (const clip of STEPS) {
      const s = S.get(`${sheet}/${clip}`);
      if (!s) continue; // no todos tienen todos los clips
      const r = s.med / idle;
      if (!inRange(r, 0.8, 1.2)) t[3].push(`${label}: ${clip} mide ${f2(r)}× el reposo`);
    }
    // 5 PIES
    for (const clip of FEET) {
      const s = S.get(`${sheet}/${clip}`);
      if (!s) continue;
      if (Math.abs(s.feetMed) > 9) t[4].push(`${label}: ${clip} pies ${s.feetMed > 0 ? 'hundidos' : 'flotando'} ${f1(Math.abs(s.feetMed))} u`);
      else if (s.feetMax > 9) t[4].push(`${label}: ${clip} se hunde ${f1(s.feetMax)} u bajo el suelo en algún cuadro`);
      else if ((clip === 'idle' || clip === 'walk-intro') && -s.feetMin > 12) t[4].push(`${label}: ${clip} flota ${f1(-s.feetMin)} u sobre el suelo en algún cuadro`);
    }
  }
  const names = ['REPOSO', 'JUGADOR=RIVAL', 'CARRERA', 'PASOS', 'PIES'];
  rows.push({ id, t, names, note });
  failed += t.reduce((n, a) => n + (a.length ? 1 : 0), 0);
}

console.log(`Referencia de reposo (unidades de cancha, sin Gus): jugador ${f1(REF.back)} · rival ${f1(REF.front)} · de pie = ${UNITS}\n`);
console.log('PERSONAJE  ' + rows[0].names.map((n) => n.padEnd(14)).join(''));
for (const { id, t } of rows) console.log(id.toUpperCase().padEnd(11) + t.map((a) => (a.length ? 'FALLA' : 'ok').padEnd(14)).join(''));
console.log('');
for (const { id, t, names } of rows) {
  t.forEach((a, i) => a.forEach((m) => console.log(`  ✗ ${id} · ${names[i]}: ${m}`)));
}
if (DETAIL) {
  console.log('\nDetalle (unidades de cancha: med = alto mediano del clip, pies = distancia al ancla; + hundido, - flota):');
  for (const sheet of SHEET_IDS) {
    for (const clip of MOVES) {
      const s = S.get(`${sheet}/${clip}`);
      if (s) console.log(`  ${sheet.padEnd(10)} ${clip.padEnd(11)} med ${f1(s.med).padStart(6)}  min ${f1(s.min).padStart(6)}  max ${f1(s.max).padStart(6)}  salto ${f2(s.step)}  pies ${f1(s.feetMed).padStart(6)} (rango ${f1(s.feetRange)})`);
    }
  }
}
const total = rows.length * 5;
console.log(`\n${total - failed} de ${total} pruebas OK (${rows.length} personajes × 5).`);
process.exit(failed ? 1 : 0);
