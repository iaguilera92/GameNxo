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
const M = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
apply(M, [
  [
    '  helicopterRigSx?: number;\n  helicopterCustom?: boolean;\n',
    '  helicopterRigSx?: number;\n  helicopterCustom?: boolean;\n  /** (30-11-2026) cámara antes del acercamiento del HELICÓPTERO (se devuelve al terminar) */\n  camFrom?: { zoom: number; x: number; y: number };\n',
  ],
  [
    '    const customSmash = helicopter && this.tickHelicopterJump(run, A, t);\n',
    '    const customSmash = helicopter && this.tickHelicopterJump(run, A, t);\n    if (helicopter) this.legendHeliCam(run, A, t);\n',
  ],
  [
    '  /** (30-11-2026) HELICÓPTERO: apaga (`off`) o vuelve a encender el aura',
    "  /**\n   * (30-11-2026, usuario) HELICÓPTERO: acercamiento de la cámara al que la lanza desde el salto (HELICOPTER.zoom, entra en zoomInMs) y sigue su\n   * salto en diagonal mientras gira; con el smash se aleja (zoomOutMs) para ver el trueno sobre el rival. Los dos teléfonos (el rival online\n   * también se acerca a quien la lanza).\n   */\n  private legendHeliCam(run: LegendRun, A: Actor, t: number) {\n    const L = run.plan.lift;\n    const fin = run.plan.shots[run.plan.shots.length - 1];\n    if (!L || t < L.t0) return;\n    const H = HELICOPTER;\n    const cam = this.cameras.main;\n    const f = (run.camFrom ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY });\n    const kin = clamp((t - L.t0) / H.zoomInMs, 0, 1);\n    const kout = clamp((t - fin.t0) / H.zoomOutMs, 0, 1);\n    const u = Math.min(kin, 1 - kout);\n    const k = u * u * (3 - 2 * u);\n    const p = project(A.x, A.y, (A.lift ?? 0) + 60);\n    cam.setZoom(f.zoom * (1 + (H.zoom - 1) * k));\n    cam.scrollX = f.x + (p.sx - cam.width / 2 - f.x) * k;\n    cam.scrollY = f.y + (p.sy - cam.height / 2 - f.y) * k;\n  }\n\n  /** (30-11-2026) HELICÓPTERO: apaga (`off`) o vuelve a encender el aura",
  ],
  [
    '        if (run.helicopterRigSx !== undefined) A.ch.rig.scaleX = run.helicopterRigSx; // (se cortó en pleno giro sin hoja)\n',
    '        if (run.helicopterRigSx !== undefined) A.ch.rig.scaleX = run.helicopterRigSx; // (se cortó en pleno giro sin hoja)\n        const f = run.camFrom;\n        if (f) this.cameras.main.setZoom(f.zoom).setScroll(f.x, f.y); // la cámara vuelve a donde estaba\n',
  ],
]);
console.log('ok');
