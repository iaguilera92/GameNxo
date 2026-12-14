const fs = require('fs');
const rm = require('../_temp/rmblock.cjs');
const edit = require('../_temp/rep.cjs');
const dropLines = (file, preds) => {
  let s = fs.readFileSync(file, 'utf8');
  const ls = s.split(/(?<=\n)/);
  const out = ls.filter((l) => !preds.some((p) => p(l)));
  console.log(file, 'quitadas', ls.length - out.length);
  fs.writeFileSync(file, out.join(''));
};
dropLines('src/domain/infernoPowers.ts', [
  (l) => l.includes("{ id: 'meteor', name: 'METEORITOS'"),
  (l) => l.includes('METEORITOS: ULTI ') && l.includes('(12-12-2026, usuario)'),
  (l) => l.includes('3 o 4 rocas ardientes en la mitad rival'),
]);
edit('src/domain/infernoPowers.ts', [[`| 'acid' | 'meteor' | 'energy'`, `| 'acid' | 'energy'`]]);
dropLines('src/domain/shopCatalog.ts', [(l) => l.includes("{ id: 'inferno:meteor'")]);
edit('src/domain/shopCatalog.ts', [[`|| power === 'acid' || power === 'meteor' ? 'epica'`, `|| power === 'acid' ? 'epica'`]]);
dropLines('src/domain/shopBlurbs.ts', [(l) => l.trim().startsWith("meteor: 'Lluvia de meteoritos'")]);
edit('src/ai/botKit.ts', [[`'barrage', 'acid', 'meteor'];`, `'barrage', 'acid']; // (cambio 985) sin METEORITOS`]]);
dropLines('src/fx/ImpactFx.ts', [(l) => l.trim().startsWith('meteor: { flash: 0xffd3a0')]);
dropLines('src/fx/infernoGaze.ts', [(l) => l.trim().startsWith('meteor: { edge: 0x9b2c12')]);
dropLines('src/fx/wallFx.ts', [(l) => l.trim().startsWith('meteor: { hot: 0xffd3a0')]);
// InfernoFx
rm('src/fx/InfernoFx.ts', '/** METEORITOS: esfera de fuego y cola de brasas', 'private updateMeteor(');
dropLines('src/fx/InfernoFx.ts', [
  (l) => l.trim().startsWith('meteor: { halo: 0xff4a12'),
  (l) => l.trim() === 'this.meteorGfx?.setVisible(false);',
  (l) => l.trim().startsWith('private meteorGfx?: Phaser.GameObjects.Graphics;'),
]);
edit('src/fx/InfernoFx.ts', [
 [`  meteor: {
    ghostTint: 0xff7a1a,
    ghostRamp: [0x632012, 0xffd3a0],
    cine: { colors: { core: 0xfff1c2, gold: 0xff9b3d, hot: 0xc93413, cyan: 0xffc27a }, aura: [[1.3, 0xc93413, 0.24], [1.08, 0xff6a18, 0.2], [0.86, 0xffd3a0, 0.24]], flashTint: 0xff9b3d },
    hit: { ring: 0xff6a18, star: 0xfff1c2, flash: [255, 150, 70] },
  },
`, ``],
 [`export type ProceduralBall = 'ultra' | 'barrage' | 'energy' | 'hurricane' | 'default' | 'meteor'; // default y METEORITOS se dibujan por código.`, `export type ProceduralBall = 'ultra' | 'barrage' | 'energy' | 'hurricane' | 'default'; // default se dibuja por código. (cambio 985) sin METEORITOS`],
 [` || el === 'default' || el === 'meteor';`, ` || el === 'default';`],
 [`    if (this.el === 'meteor') {
      this.updateMeteor(ball, air, R, d, dt);
      return;
    }
`, ``]]);
