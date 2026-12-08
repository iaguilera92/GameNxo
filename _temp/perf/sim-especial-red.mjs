import * as B from './sim-bundle.mjs';
const { COURT, NET_X, GRAVITY, stepBall, aimDipShot, aimShot } = B;
console.log('COURT', JSON.stringify(COURT), 'NET_X', NET_X, 'G', GRAVITY, 'SHOT_SPEED', B.SHOT_SPEED, 'SMASH_MULT', B.SMASH_SPEED_MULT);
const NET_ZONE_X = NET_X - 170;
const guideServiceLine = () => NET_X - (NET_X - COURT.left) * 0.538;
const rivalServiceLine = COURT.right - (guideServiceLine() - COURT.left);
console.log('rivalServiceLine', rivalServiceLine.toFixed(0), 'mitad actual', ((NET_X + rivalServiceLine) / 2).toFixed(0));
function run(label, px, py, tx, ty, T, margin = 6, z0 = 100) {
  const s = { x: px, y: py, z: z0, vx: 0, vy: 0, vz: 0 };
  aimDipShot(s, tx, ty, T, margin);
  const g = s.g ?? GRAVITY;
  const sp = Math.hypot(s.vx, s.vy);
  let t = 0, bounces = [], net = false; let lastVz = 0; let first = null;
  const dt = 1 / 240;
  while (t < 6 && bounces.length < 5) {
    const ev = stepBall(s, dt);
    t += dt;
    if (ev === 'net') net = true;
    if (ev === 'bounce') { bounces.push({ t: +t.toFixed(2), x: Math.round(s.x), y: Math.round(s.y), vzAfter: Math.round(s.vz) }); }
  }
  console.log(label.padEnd(34), 'g=' + Math.round(g), 'vel horiz=' + Math.round(sp), 'T=' + T.toFixed(2), net ? 'RED' : '', bounces.map((b) => `b${b.t}s x${b.x} vz${b.vzAfter}`).join(' | '));
}
const px = NET_ZONE_X + 20, py = (COURT.top + COURT.bottom) / 2;
const sideY = py + 90;
const mid = (NET_X + rivalServiceLine) / 2;
const dist = (tx, ty) => Math.hypot(tx - px, ty - py);
console.log('--- ACTUAL (mitad, T min 0.55)');
for (const ty of [py, sideY]) run('actual mitad', px, py, mid, ty, Math.max(0.55, dist(mid, ty) / (B.SHOT_SPEED * B.SMASH_SPEED_MULT)));
console.log('--- a la linea de saque / T');
for (const off of [0, 25, 45]) for (const k of [1.0, 1.3, 1.6, 2.0]) {
  const tx = rivalServiceLine - off; const ty = sideY;
  run(`linea-${off} vel x${k}`, px, py, tx, ty, Math.max(0.3, dist(tx, ty) / (B.SHOT_SPEED * k)));
}