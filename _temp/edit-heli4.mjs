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
const E = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/logic/EnergyRally.ts';
apply(E, [
  [
    '  move?: { t0: number; t1: number; from: P2; to: P2 };\n}',
    '  move?: { t0: number; t1: number; from: P2; to: P2 };\n  /** (30-11-2026) HELICÓPTERO: desde la T salta en diagonal (adelante y a la derecha) hasta quedar bajo el globo, girando, entre t0 y t1 */\n  hop?: { t0: number; t1: number; from: P2; to: P2 };\n}',
  ],
  [
    '  const apex: P3 = { x: spot.x + 26, y: spot.y, z: H.apexZ };\n',
    '  // (30-11-2026, usuario) HELICÓPTERO: el globito se va a la DERECHA (y un poco hacia la red): el que la lanza salta en diagonal hasta él\n  const HC = HELICOPTER;\n  const apex: P3 = helicopter\n    ? { x: spot.x + HC.hopX + 26, y: clamp(spot.y + HALF_W * HC.hopY, COURT.top + 40, COURT.bottom - 40), z: H.apexZ }\n    : { x: spot.x + 26, y: spot.y, z: H.apexZ };\n',
  ],
  [
    '    move,\n  };\n}\n',
    '    move,\n    ...(helicopter ? { hop: { t0: jump0, t1: fin0 - HC.windupMs, from: { ...spot }, to: { x: apex.x - 26, y: apex.y } } } : {}),\n  };\n}\n',
  ],
  [
    'export const HELICOPTER = { jumpMs: 280, spinMs: 3000, turnMs: 500, tiltMs: 240, windupMs: 180 } as const;\n',
    '/**\n * ULTI LEGENDARIA HELICÓPTERO (sobre el guion del HURACÁN). (30-11-2026, usuario) salto y giro ×3 más rápidos (jumpMs 280 → 95, turnMs 500 → 167,\n * tiltMs 240 → 80) y el smash final rápido (windupMs 180 → 60, cuadros del golpe en 45 / 110 ms). `hopX` / `hopY`: el globito cae adelante y a la\n * derecha de la T (hopY × medio ancho de la cancha) y el salto va en diagonal hasta él. `zoom`: acercamiento de la cámara mientras gira.\n */\nexport const HELICOPTER = { jumpMs: 95, spinMs: 3000, turnMs: 167, tiltMs: 80, windupMs: 60, swing1Ms: 45, swing2Ms: 110, hopX: 60, hopY: 0.5, zoom: 1.4, zoomInMs: 350, zoomOutMs: 450 } as const;\n',
  ],
  [
    '  return { frame: swing < 0 ? 4 : swing < 100 ? 5 : swing < 245 ? 6 : 7, tilt: 0 };',
    '  return { frame: swing < 0 ? 4 : swing < H.swing1Ms ? 5 : swing < H.swing2Ms ? 6 : 7, tilt: 0 };',
  ],
  [
    '  const M = plan.move;\n  if (M) {\n    const u = clamp((t - M.t0) / Math.max(1, M.t1 - M.t0), 0, 1);',
    '  // (30-11-2026) HELICÓPTERO: el salto en diagonal desde la T hasta quedar bajo el globo\n  const J = plan.hop;\n  if (J && t >= J.t0) {\n    const u = clamp((t - J.t0) / Math.max(1, J.t1 - J.t0), 0, 1);\n    const e = u * u * (3 - 2 * u);\n    out.x = J.from.x + (J.to.x - J.from.x) * e;\n    out.y = J.from.y + (J.to.y - J.from.y) * e;\n    return out;\n  }\n  const M = plan.move;\n  if (M) {\n    const u = clamp((t - M.t0) / Math.max(1, M.t1 - M.t0), 0, 1);',
  ],
]);
console.log('ok');
