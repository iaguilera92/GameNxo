const edit = require('../_temp/rep.cjs');
edit('src/logic/NetDuel.ts', [[`// ---------------------------------------------------------------- globo disparado`, `/**
 * (cambio 984, usuario) lo que se ve sobre el personaje: el ACIERTO en grande (¡PERFECTO! hasta msGood, BIEN hasta msOk; si no, PRONTO /
 * TARDE según el lado del cierre) y, chico debajo, los ms con su lado ("4 ms antes", "12 ms tarde", "justo"). null = sin toque.
 */
export function tapVerdict(d: number | null): { title: string; sub: string } {
  if (d === null) return { title: '¡SIN TOQUE!', sub: '' };
  const r = Math.round(d);
  const tier = msTier(r);
  const title = tier === 'good' ? '¡PERFECTO!' : tier === 'ok' ? 'BIEN' : r < 0 ? 'PRONTO' : 'TARDE';
  const sub = r === 0 ? 'justo' : \`\${Math.abs(r)} ms \${r < 0 ? 'antes' : 'tarde'}\`;
  return { title, sub };
}
// ---------------------------------------------------------------- globo disparado`]]);
edit('src/scenes/MatchScene.ts', [
[`    const h = this.duelMsPos(who);
    this.popText(h.x, h.y, diffLabel(ms), col, 44);
  }`, `    const h = this.duelMsPos(who);
    this.duelPopVerdict(h, ms, col);
  }
  /** (cambio 984, usuario) el acierto grande (¡PERFECTO! / BIEN / PRONTO / TARDE) y, chico debajo, los ms ("4 ms antes") */
  private duelPopVerdict(h: { x: number; y: number }, ms: number | null, col: string) {
    const v = tapVerdict(ms);
    const t = this.popText(h.x, h.y, v.title, col, ms === null ? 36 : 44);
    if (v.sub) this.popText(t.x, h.y + 34, v.sub, '#ffffff', 22);
  }`],
[`      this.popText(h.x, h.y, ms === null ? '¡SIN TOQUE!' : diffLabel(ms), tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78', ms === null ? 36 : 44);`, `      this.duelPopVerdict(h, ms, tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78'); // (cambio 984)`],
[`import { NET_DUEL, NO_TAP, botTapMs, cleanPlan, defaultAimSide, diffLabel, duelHitSide,`, `import { NET_DUEL, NO_TAP, botTapMs, cleanPlan, defaultAimSide, tapVerdict, duelHitSide,`]]);
edit('tools/test-net-duel.mjs', [[`  diffLabel,`, `  diffLabel,
  tapVerdict,`], [`assert.equal(diffLabel(null), 'SIN TOQUE');`, `assert.equal(diffLabel(null), 'SIN TOQUE');
// (cambio 984) lo que se ve: el acierto y los ms debajo
assert.deepEqual(tapVerdict(-4), { title: '¡PERFECTO!', sub: '4 ms antes' });
assert.deepEqual(tapVerdict(60), { title: 'BIEN', sub: '60 ms tarde' });
assert.deepEqual(tapVerdict(-120), { title: 'PRONTO', sub: '120 ms antes' });
assert.deepEqual(tapVerdict(140), { title: 'TARDE', sub: '140 ms tarde' });
assert.deepEqual(tapVerdict(0), { title: '¡PERFECTO!', sub: 'justo' });
assert.deepEqual(tapVerdict(null), { title: '¡SIN TOQUE!', sub: '' });`]]);
