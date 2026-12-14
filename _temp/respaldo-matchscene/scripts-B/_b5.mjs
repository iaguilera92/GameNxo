import fs from 'node:fs';
import ts from 'typescript';
import { ed, addHooks, SCENE } from './_bhelp.mjs';
ed(SCENE, [
  ["else if (this.g9cPoint() && this.g9cSt !== 'go') this.autoAim.set(0, 0);", "else if (this.tut.autoAimStraight()) this.autoAim.set(0, 0);"],
  ["if (!this.comboOn() || this.g9cBlocksCombo()) return false;", "if (!this.comboOn() || this.tut.comboTapBlocked()) return false;"],
  ["return !this.tutorial || getPlayer().level >= 10 || (this.guide === 'l9' && !this.g9Point());", "return !this.tutorial || getPlayer().level >= 10 || this.tut.comboTaughtNow();"],
  ["this.duelDecide(this.g7DuelWinner() ?? duelWinner(", "this.duelDecide(this.tut.duelWinner() ?? duelWinner("],
  ["const g7t = this.g7RivalTap();", "const g7t = this.tut.duelRivalTap();"],
  ["if (this.g7DuelPh === 'explain') return; // (27-11-2026) nivel 7", "if (this.tut.duelTapIgnored()) return; // (27-11-2026) nivel 7"],
  ["if (this.g7DuelTick(now, d, dt)) return;", "if (this.tut.duelTick(now, d, dt)) return;"],
  ["if (this.phase !== 'rally' || this.guide || this.spKind() || this.paused", "if (this.phase !== 'rally' || this.guide || this.tut.scriptedPoint() || this.paused"],
  ["setDepth(this.g6Point() === 2 && (this.g6St === 'rpause' || this.g6St === 'rget') ? 6012 : feet.sy + 1);", "setDepth(this.tut.racketArrowOnTop() ? 6012 : feet.sy + 1);"],
  ["const far = (a === this.bot && this.g6Point() === 1) || (a === this.player && this.g6Point() === 2) ? 1.4 : 1;", "const far = this.tut.racketFliesFar(a) ? 1.4 : 1;"],
  ["const peak = charH * R.arcK * ((a === this.bot && this.g6Point() === 1) || (a === this.player && this.g6Point() === 2) ? 1.8 : 1);", "const peak = charH * R.arcK * (this.tut.racketFliesFar(a) ? 1.8 : 1);"],
  ["if (a === this.bot && (this.g6Point() === 1 || this.g6Smash || (this.g9Point() && !this.g9RacketChase())) && this.phase === 'rally') continue;", "if (a === this.bot && this.tut.rivalRacketLeft() && this.phase === 'rally') continue;"],
  ["if (a === this.bot && this.g6Smash && this.phase !== 'rally') {", "if (a === this.bot && this.tut.rivalSmashLesson() && this.phase !== 'rally') {"],
  ["if (a === this.bot && this.g9Point()) this.tutMission('tSky');", "if (a === this.bot) this.tut.onRivalSkyLaunch();"],
  ["if (side === 'player' && this.g8Point() !== 0) this.tutMission('tZone');", "if (side === 'player' && !this.tut.zoneMissionLater()) this.tutMission('tZone');"],
]);
// el COMBO pregunta lo mismo en todos lados: "¿es la lección del COMBO (nivel 9, P1)?"
let t = fs.readFileSync(SCENE, 'utf8');
const s = ts.createSourceFile(SCENE, t, ts.ScriptTarget.Latest, true);
const c = s.statements.find((x) => ts.isClassDeclaration(x) && x.name?.text === 'MatchScene');
const want = new Set(['autoTick', 'comboCharge', 'readyBotCombo', 'startComboPause', 'startComboSplit', 'createComboGesture', 'gestureFigs', 'eatGestureDots', 'drawComboGesture', 'tickRivalComboCue']);
const edits = [];
for (const m of c.members) {
  if (!(m.name && ts.isIdentifier(m.name) && want.has(m.name.text))) continue;
  const v = (n) => { if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword && n.expression.name.text === 'g9cPoint' && n.arguments.length === 0) edits.push([n.getStart(), n.getEnd()]); ts.forEachChild(n, v); };
  v(m);
}
for (const [a, b] of edits.sort((x, y) => y[0] - x[0])) t = t.slice(0, a) + 'this.tut.comboLesson()' + t.slice(b);
fs.writeFileSync(SCENE, t);
console.log('comboLesson:', edits.length);
addHooks('B5, duelo, raqueta, poderes y COMBO', [
  { sig: 'comboLesson(): boolean', doc: 'COMBO (barra, pausa, figura, AUTO, cue del rival): es la lección del COMBO (nivel 9, P1)', neutral: '() => false',
    impl: `comboLesson() {
    return this.l9c.g9cPoint();
  }` },
  { sig: 'autoAimStraight(): boolean', doc: 'autoTick: el AUTO pega recto (nivel 9, P1, salvo el golpe final)', neutral: '() => false',
    impl: `autoAimStraight() {
    return this.l9c.g9cPoint() && this.l9c.g9cSt !== 'go';
  }` },
  { sig: 'comboTapBlocked(): boolean', doc: 'comboCanTap: el COMBO no se puede tocar todavía (nivel 9, P1, fuera de su momento)', neutral: '() => false',
    impl: `comboTapBlocked() {
    return this.l9c.g9cBlocksCombo();
  }` },
  { sig: 'comboTaughtNow(): boolean', doc: 'comboOn: el COMBO ya está aunque el nivel sea bajo (nivel 9, desde el P2... y su P1 lo enseña)', neutral: '() => false',
    impl: `comboTaughtNow() {
    return this.m.guide === 'l9' && !this.l9.g9Point();
  }` },
  { sig: 'duelWinner(): Who | null', doc: 'duelAllRounds: el ganador del DUELO lo pone el guion (nivel 7); null = el de las rondas', neutral: '() => null',
    impl: `duelWinner() {
    return this.l7.g7DuelWinner();
  }` },
  { sig: 'duelRivalTap(): number | null', doc: 'duelRingOn: cuándo toca el rival en el DUELO (nivel 7); null = su cerebro', neutral: '() => null',
    impl: `duelRivalTap() {
    return this.l7.g7RivalTap();
  }` },
  { sig: 'duelTapIgnored(): boolean', doc: 'duelTap: tu toque no cuenta (nivel 7, durante la explicación del DUELO)', neutral: '() => false',
    impl: `duelTapIgnored() {
    return this.l7.g7DuelPh === 'explain';
  }` },
  { sig: 'duelTick(now: number, d: DuelState, dt: number): boolean', doc: 'tickDuel: true = la guía del DUELO (nivel 7) lleva este cuadro', neutral: '() => false',
    impl: `duelTick(now: number, d: DuelState, dt: number) {
    return this.l7.g7DuelTick(now, d, dt);
  }` },
  { sig: 'racketArrowOnTop(): boolean', doc: 'drawRacketArrow: la flecha a tu raqueta sobre el oscuro (nivel 6, P3)', neutral: '() => false',
    impl: `racketArrowOnTop() {
    return this.l6.g6Point() === 2 && (this.l6.g6St === 'rpause' || this.l6.g6St === 'rget');
  }` },
  { sig: 'racketFliesFar(a: Actor): boolean', doc: 'loseRacket: la raqueta sale más lejos y más alta (nivel 6: la del rival en el P2, la tuya en el P3)', neutral: '() => false',
    impl: `racketFliesFar(a: Actor) {
    return (a === this.m.bot && this.l6.g6Point() === 1) || (a === this.m.player && this.l6.g6Point() === 2);
  }` },
  { sig: 'rivalRacketLeft(): boolean', doc: 'racketPickup: el rival no recoge su raqueta en el peloteo (niveles 6 y 9)', neutral: '() => false',
    impl: `rivalRacketLeft() {
    return this.l6.g6Point() === 1 || this.smash.g6Smash || (this.l9.g9Point() && !this.l9.g9RacketChase());
  }` },
  { sig: 'rivalSmashLesson(): boolean', doc: 'recoverRacket: el SMASH guiado del nivel 6 está en curso (al recoger su raqueta, el rival reacciona al punto)', neutral: '() => false',
    impl: `rivalSmashLesson() {
    return this.smash.g6Smash;
  }` },
  { sig: 'onRivalSkyLaunch(): void', doc: 'skyLaunch: mandaste al rival a las estrellas (nivel 9: su misión)', neutral: '() => undefined',
    impl: `onRivalSkyLaunch() {
    if (this.l9.g9Point()) this.m.tutMission('tSky');
  }` },
  { sig: 'zoneMissionLater(): boolean', doc: 'zoneStart: la misión de la ZONA sale después, al ganar el punto (nivel 8, P1)', neutral: '() => false',
    impl: `zoneMissionLater() {
    return this.l8.g8Point() === 0;
  }` },
]);
