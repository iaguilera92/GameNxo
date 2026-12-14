import fs from 'node:fs';
import { ed, addHooks, SCENE, DIR } from './_bhelp.mjs';
const F = '// (paso 6) vive en match/tutorial/TutorialDirector.ts; reenvío con el mismo nombre (se borra en el paso 15)\n';
ed(SCENE, [
  [F + `  private defGuided() {
    return this.tutDirector.defGuided();
  }`, `/** pausas del tutorial y momentos guiados en que el DEFENSIVO está bloqueado a propósito: sin aviso. (paso 6, B2) de vuelta del director: lo
   * del tutorial va en this.tut.defensiveGuided(), en el mismo lugar del || (todo es de solo lectura) */
  private defGuided() {
    return !!(this.remateCine || this.remateFall || this.tut.defensiveGuided() || this.paused || this.cineLock || this.duel || !this.unlocked('defensive'));
  }`],
  [F + `  private tutNetGuard(v: Who) {
    return this.tutDirector.tutNetGuard(v);
  }`, `/** (paso 6, B2) de vuelta del director (es del partido: tutorial por nivel, sin guía); lo de la guía, por ganchos */
  private tutNetGuard(v: Who) {
    return (
      v === 'bot' && this.tutorial && !this.doubles && getPlayer().level < TUTORIAL_DUEL_LEVEL &&
      this.player.x >= NET_ZONE_X && !this.ball.power && !this.tut.scriptedPoint() && !this.doingGuidePoint()
    );
  }`],
  [F + `  private doingGuidePoint() {
    return this.tutDirector.doingGuidePoint();
  }`, `/** ¿punto guiado o de ejercicio? (paso 6, B2) con guía lo responde el director; sin guía, el ejercicio del tutorial por nivel */
  private doingGuidePoint() {
    return this.tut.guidedPoint() ?? this.lessonPractice();
  }`],
  [F + `  private tutLowLevel() {
    return this.tutDirector.tutLowLevel();
  }`, `/** (26-11-2026, usuario) tutorial: el rival no hace el REMATE con salto (el del círculo) hasta después de enseñarlo (nivel 7). (paso 6, B2)
   * de vuelta del director; el nivel 5, P4 y el nivel 7, P1 (el rival muestra su SMASH) van por this.tut.botRemateLesson() */
  private tutLowLevel() {
    return this.tutorial && getPlayer().level < BOT_REMATE_LEVEL && !this.tut.botRemateLesson();
  }`],
]);
// el director ya no los tiene
let d = fs.readFileSync(DIR, 'utf8');
const cut = (re) => { const n = (d.match(re) || []).length; if (n !== 1) throw new Error('director ' + re); d = d.replace(re, ''); };
cut(/  \/\*\* pausas del tutorial y momentos guiados en que el DEFENSIVO está bloqueado a propósito: sin aviso \*\/\n  defGuided\(\) \{\n[\s\S]*?\n  \}\n/);
cut(/  tutNetGuard\(v: Who\) \{\n[\s\S]*?\n  \}\n/);
cut(/  \/\*\* \(26-11-2026, usuario\) tutorial: el rival no hace el REMATE con salto[^\n]*\n  tutLowLevel\(\) \{\n[\s\S]*?\n  \}\n/);
fs.writeFileSync(DIR, d);
addHooks('B2, métodos puente de la escena', [
  { sig: 'defensiveGuided(): boolean', doc: 'defGuided: el DEFENSIVO está apagado a propósito por la guía (sin aviso de por qué no salió)', neutral: '() => false',
    impl: `defensiveGuided() {
    return !!(this.l8.g8ControlsBlocked() || this.l9.g9Point() || this.l2.l2Freeze || this.l2.l2DefLocked() || this.l4.g4Point() !== null || this.l5.g5Point() !== null ||
      this.l6.g6Point() === 1 || this.l6.g6Point() === 2 || this.l7.g7Point() !== null || this.sp.spKind());
  }` },
  { sig: 'scriptedPoint(): boolean', doc: 'tutNetGuard: punto con guion (globo, cortita, remate, ESPECIAL o DEFENSIVO guiados)', neutral: '() => false',
    impl: `scriptedPoint() {
    return !!this.sp.spKind();
  }` },
  { sig: 'guidedPoint(): boolean | null', doc: 'doingGuidePoint: null = sin guía (decide el ejercicio por nivel); si no, si el punto es guiado', neutral: '() => null',
    impl: `guidedPoint(): boolean | null {
    return this.doingGuidePoint();
  }` },
]);
