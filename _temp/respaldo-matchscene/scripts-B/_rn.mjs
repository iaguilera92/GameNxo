import fs from 'node:fs';
const f = 'src/scenes/MatchScene.ts';
let t = fs.readFileSync(f, 'utf8');
const ren = { g9cRes: 'comboLessonResist', g9Ok: 'powerReady', g9BotWaiting: 'botWaits', g6Dim: 'stunOnTop', g9Spot: 'returnSpot', g9UltiWait: 'readyOff', g5Hold: 'lobHeld', guideWait: 'chargePoseWait' };
for (const [a, b] of Object.entries(ren)) {
  if (new RegExp(`\\b${b}\\b`).test(t)) throw new Error('ya existe ' + b);
  const re = new RegExp(`(?<![\\w$.])${a}\\b`, 'g');
  const n = (t.match(re) || []).length;
  t = t.replace(re, b);
  console.log(a, '->', b, n);
}
fs.writeFileSync(f, t);

