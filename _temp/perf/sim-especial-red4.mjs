import * as B from './sim-bundle.mjs';
const { COURT, NET_X, GRAVITY, stepBall, aimDipShot, aimShot } = B;
console.log('HIT_MAX_Z', B.HIT_MAX_Z, 'BOUNCE_DAMP', B.BOUNCE_DAMP);
const NET_ZONE_X = NET_X - 170;
const rivalServiceLine = COURT.right - ((NET_X - (NET_X - COURT.left) * 0.538) - COURT.left);
function run(label, px, py, z0, tx, ty, T, damp) {
  const s = { x: px, y: py, z: z0, vx: 0, vy: 0, vz: 0 };
  if (label.startsWith('aim')) aimShot(s, tx, ty, Math.hypot(tx - px, ty - py) / T, 6); else aimDipShot(s, tx, ty, T, 6);
  if (damp && damp > 5) { const gg = s.g ?? GRAVITY; const vArr = Math.abs(s.vz - gg * T); const vTarget = Math.sqrt(2 * GRAVITY * damp); s.damp = Math.min(1.0, Math.max(0.5, (vTarget * gg) / (GRAVITY * vArr))); damp = s.damp; } else if (damp) s.damp = damp;
  const g = s.g ?? GRAVITY; const sp = Math.hypot(s.vx, s.vy);
  let t = 0, n = 0, tB1 = 0, xB1 = 0, apex = 0, tBase = null, zBase = null, net = false, outAt = null;
  const dt = 1 / 480; let prevVz = 0;
  while (t < 4) {
    const ev = stepBall(s, dt); t += dt;
    if (ev === 'net') net = true;
    if (ev === 'bounce') { n++; if (n === 1) { tB1 = t; xB1 = s.x; apex = (s.vz * s.vz) / (2 * GRAVITY); } if (n === 2) break; }
    if (n === 1 && tBase === null && s.x >= COURT.right) { tBase = t - tB1; zBase = s.z; }
  }
  console.log(label.padEnd(30), 'veloc=' + Math.round(sp), 'T=' + T.toFixed(2), 'g=' + Math.round(g), 'bote1 x=' + Math.round(xB1), 'apex=' + Math.round(apex), 'cruza fondo a +' + (tBase ? tBase.toFixed(2) + 's z=' + Math.round(zBase) : 'no') + ' | 2.Ãƒâ€šÃ‚Âº bote x=' + Math.round(s.x), net ? 'RED' : '');
}
const py = (COURT.top + COURT.bottom) / 2, px = NET_ZONE_X + 30;
for (const z0 of [24, 40, 70]) {
  console.log('--- dip + rebote calculado, z de golpe', z0);
  for (const apex of [60, 90, 120]) for (const k of [1.3, 1.6]) {
    const tx = rivalServiceLine - 30, ty = py + 90; const d = Math.hypot(tx - px, ty - py);
    run(`dip vel x${k} apex ${apex}`, px, py, z0, tx, ty, Math.max(0.3, d / (B.SHOT_SPEED * k)), apex);
  }
}