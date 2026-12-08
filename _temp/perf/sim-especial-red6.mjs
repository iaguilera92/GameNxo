import * as B from './sim-bundle.mjs';
const { COURT, NET_X, GRAVITY, stepBall, aimDipShot, BOUNCE_DAMP } = B;
const NET_ZONE_X = NET_X - 170;
const rivalServiceLine = COURT.right - ((NET_X - (NET_X - COURT.left) * 0.538) - COURT.left);
const py = (COURT.top + COURT.bottom) / 2;
function run(label, px, z0, mode) {
  const tx = mode === 'antes' ? (NET_X + rivalServiceLine) / 2 : rivalServiceLine - 35, ty = py + 90;
  const s = { x: px, y: py, z: z0, vx: 0, vy: 0, vz: 0 };
  const speed = B.SHOT_SPEED * B.SMASH_SPEED_MULT;
  const d = Math.hypot(tx - s.x, ty - s.y);
  if (mode === 'antes') aimDipShot(s, tx, ty, Math.max(0.55, d / speed), 6);
  else { const T = Math.max(0.3, d / (speed * 0.8)); aimDipShot(s, tx, ty, T, 6); if (s.g) s.damp = 1 + Math.min(BOUNCE_DAMP, 420 / Math.max(1, Math.abs(s.vz - s.g * T))); }
  const g = s.g ?? GRAVITY, sp = Math.hypot(s.vx, s.vy);
  let t = 0, n = 0, tB1 = 0, xB1 = 0, apex = 0, tBase = null, zBase = null, net = false, bounces = [];
  while (t < 5 && n < 4) {
    const ev = stepBall(s, 1 / 480); t += 1 / 480;
    if (ev === 'net') { net = true; break; }
    if (ev === 'bounce') { n++; bounces.push(`b${n} x${Math.round(s.x)} apex${Math.round((s.vz * s.vz) / (2 * GRAVITY))}`); if (n === 1) { tB1 = t; } }
    if (n === 1 && tBase === null && s.x >= COURT.right) { tBase = t - tB1; zBase = s.z; }
  }
  console.log(label.padEnd(26), 'veloc=' + Math.round(sp), 'g=' + Math.round(g), net ? 'RED' : '', bounces.join(' | '), '| cruza el fondo a +' + (tBase ? tBase.toFixed(2) + 's z=' + Math.round(zBase) : 'no'));
}
for (const px of [NET_ZONE_X + 5, NET_ZONE_X + 80]) for (const z0 of [22, 40, 70]) { run(`AHORA  x${px - NET_ZONE_X} z${z0}`, px, z0, 'ahora'); }