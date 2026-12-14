const fs = require('fs');
const edit = require('../_temp/rep.cjs');
const f = 'src/scenes/MatchScene.ts';
// 1) borrar startFlip + flipLandFx (desde su comentario hasta el cierre de flipLandFx)
{
  let s = fs.readFileSync(f, 'utf8');
  const a = s.indexOf('  /**\r\n   * VOLTERETA: llegas a la pelota') >= 0 ? s.indexOf('  /**\r\n   * VOLTERETA: llegas a la pelota') : s.indexOf('  /**\n   * VOLTERETA: llegas a la pelota');
  const endMark = 'if (mine) navigator.vibrate?.([20, 15, 35]);';
  const b0 = s.indexOf(endMark, a);
  const b = s.indexOf('}', b0) + 1;
  if (a < 0 || b0 < 0) throw new Error('no flip block');
  let e = b; while (s[e] === '\r' || s[e] === '\n') e++;
  // dejar un salto de línea
  const nl = s.includes('\r\n') ? '\r\n' : '\n';
  s = s.slice(0, a) + s.slice(e);
  fs.writeFileSync(f, s);
}
edit(f, [
 [`    // VOLTERETA (dos volteretas en arco, revés al caer) y PATINAJE (patinas dejando un camino de hielo)
    if (getProfile().defensive === 'flip') return this.startFlip();
    if (getProfile().defensive === 'skate')`, `    // PATINAJE (patinas dejando un camino de hielo). (cambio 985, usuario) sin VOLTERETA
    if (getProfile().defensive === 'skate')`],
 [`import { BLINK, DASH_WARP, FLIP, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, flipPose, skateEase, skateLean } from '../logic/DefensiveMoves';`, `import { BLINK, DASH_WARP, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, skateEase, skateLean } from '../logic/DefensiveMoves';`],
 [`if (kind === 'shadow' || kind === 'jump' || kind === 'flip' || kind === 'skate') return this.botFly(kind, a, to, P_X);`, `if (kind === 'shadow' || kind === 'jump' || kind === 'skate') return this.botFly(kind, a, to, P_X);`],
 [`private netBotFly: { kind: 'shadow' | 'jump' | 'flip' | 'skate' | 'wings' | 'meteor';`, `private netBotFly: { kind: 'shadow' | 'jump' | 'skate' | 'wings' | 'meteor';`],
 [`  private botFlyDur(kind: 'shadow' | 'jump' | 'flip' | 'skate', from: { x: number; y: number }, to: { x: number; y: number }) {
    const range = kind === 'shadow' ? [SHADOW.runMin, SHADOW.runMax] : kind === 'jump' ? [JUMP.airMin, JUMP.airMax] : kind === 'flip' ? [FLIP.airMin, FLIP.airMax] : [SKATE.minT, SKATE.maxT];`, `  private botFlyDur(kind: 'shadow' | 'jump' | 'skate', from: { x: number; y: number }, to: { x: number; y: number }) {
    const range = kind === 'shadow' ? [SHADOW.runMin, SHADOW.runMax] : kind === 'jump' ? [JUMP.airMin, JUMP.airMax] : [SKATE.minT, SKATE.maxT];`],
 [`if (dk === 'shadow' || dk === 'jump' || dk === 'flip' || dk === 'skate') return this.botFlyDur(dk, from, to);`, `if (dk === 'shadow' || dk === 'jump' || dk === 'skate') return this.botFlyDur(dk, from, to);`],
 [`private botFly(kind: 'shadow' | 'jump' | 'flip' | 'skate',`, `private botFly(kind: 'shadow' | 'jump' | 'skate',`],
 [`else if (dk === 'shadow' || dk === 'jump' || dk === 'flip' || dk === 'skate') this.botFly(dk, bt, target);`, `else if (dk === 'shadow' || dk === 'jump' || dk === 'skate') this.botFly(dk, bt, target);`],
 [`    if (d.kind === 'jump' || d.kind === 'flip') {
      // SUPERSALTO / VOLTERETA: despegue con polvo y el salto (altura) durante su vuelo`, `    if (d.kind === 'jump') {
      // SUPERSALTO: despegue con polvo y el salto (altura) durante su vuelo`],
 [`const kind = d?.kind === 'shadow' || d?.kind === 'jump' || d?.kind === 'flip' || d?.kind === 'skate' ||`, `const kind = d?.kind === 'shadow' || d?.kind === 'jump' || d?.kind === 'skate' ||`],
 [`      // SUPERSALTO / VOLTERETA del rival: despegue con polvo`, `      // SUPERSALTO del rival: despegue con polvo`],
 [`    } else if (f.kind === 'flip') {
      const po = flipPose(f.from, f.to, k);
      bt.x = po.x;
      bt.y = po.y;
      bt.lift = po.lift;
      bt.spin = po.spin;
      if (!f.mid && k >= 0.5) {
        f.mid = true;
        this.dustFx(po.x, po.y);
      }
      if (f.ghosts < 3 && k >= (f.ghosts + 1) / 4) {
        this.renderActorPose(bt);
        this.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    } else if (f.kind === 'skate') {`, `    } else if (f.kind === 'skate') {`],
 [`    } else if (f.kind === 'flip') this.flipLandFx(bt, f.to.x, f.to.y, false);
    else if (f.kind === 'skate')`, `    } else if (f.kind === 'skate')`],
]);
