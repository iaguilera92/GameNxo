import fs from 'node:fs';
const apply = (F, edits) => {
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${F} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};
apply('c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/heli-shots.mjs', [
  [
    "await sleep(1500);\nconst img = await send('Page.captureScreenshot', { format: 'png' });\nwriteFileSync(`${OUT}/${SKIN}-zz-despues.png`, Buffer.from(img.result.data, 'base64'));\n",
    "for (const [i, w] of [[0, 30], [1, 220], [2, 600]]) {\n  await sleep(w);\n  const img = await send('Page.captureScreenshot', { format: 'png' });\n  writeFileSync(`${OUT}/${SKIN}-zz-${i}.png`, Buffer.from(img.result.data, 'base64'));\n  console.log('zz', i, await ev(\"(() => { const m = window.__game.scene.getScene('Match'); return JSON.stringify({ botStun: +m.bot.stun.toFixed(2), legend: !!m.legend }); })()\"));\n}\n",
  ],
]);
const M = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
apply(M, [
  [
    "      this.legendHitFx(run.pb.x, run.pb.y, run.pb.z, FH.k, FH.sound, FH.volume);\n      if (!helicopter) {",
    "      this.legendHitFx(run.pb.x, run.pb.y, run.pb.z, FH.k, FH.sound, FH.volume);\n      // (30-11-2026) HELICÓPTERO: el 1.er golpe ya sale como la pelota eléctrica de la ULTI (el HURACÁN, con su viento)\n      if (helicopter) this.fire.setElement('helicopter');\n      else {",
  ],
  [
    "      if (helicopter) shockFx(this, hp.sx, hp.sy, hp.s * FH.impactK);\n      else {",
    "      if (helicopter) {\n        // (30-11-2026) la pelota eléctrica revienta en el rival: descarga y chispazo de la ULTI\n        shockFx(this, hp.sx, hp.sy, hp.s * FH.impactK);\n        infernoImpactFx(this, hp.sx, hp.sy, Math.max(0.7, hp.s) * FH.impactK, 'helicopter');\n      } else {",
  ],
  [
    "    this.fire.update(s, run.finalFired || (!helicopter && t >= s0.t0 && t < K.t0), true);",
    "    this.fire.update(s, run.finalFired || (t >= s0.t0 && t < K.t0), true);",
  ],
]);
console.log('ok');
