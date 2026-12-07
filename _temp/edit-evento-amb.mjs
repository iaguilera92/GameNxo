import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
function edit(file, pairs) {
  const p = root + file;
  let s = readFileSync(p, 'utf8');
  const crlf = s.includes('\r\n');
  s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} coincidencias de\n${a.slice(0, 160)}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
  console.log('ok', file);
}
edit('view/CourtView.ts', [
  [`  /** (19-11-2026, usuario) mapa EXCLUSIVO de un modo: '2v2' = solo sale en los partidos 2v2 (y el 2v2 solo usa los suyos) */
  only?: '2v2';`, `  /** (19-11-2026, usuario) mapa EXCLUSIVO de un modo: '2v2' = solo sale en los partidos 2v2 (y el 2v2 solo usa los suyos); 'evento' = solo EVENTOS (lo pide su mapa) */
  only?: '2v2' | 'evento';`],
  [`  { key: 'ambiente-1-2v2',`, `  // (08-12-2026, usuario) EVENTOS, CANCHA EXTREMA: volcán al fondo, ríos de lava y gradas a los lados (1254 -> 1536; original en
  // _temp/respaldo_oficial/ambientes/ambiente-evento-1-1254.png). Muro del fondo medido en la de 1254: valla y 190, borde del muro y 232,
  // pie y 268 (x 1,2249). Cancha de basalto (court 'volcano') con las líneas de halo naranja. Solo sale en EVENTOS (domain/eventosConfig.ts)
  { key: 'ambiente-evento-1', file: 'ambiente-evento-1.webp', w: 1536, h: 1536, scaleH: 1024, courtDY: 52, zoom: 0.7, fixedScale: true, wallBottomY: 328, wallTopY: 284, fenceTopY: 233, surface: 'hard', court: 'volcano', sky: 0x2b1352, footer: 0x1d1b2b, edges: { top: 0x3a1a62, bottom: 0x1d1b2b }, only: 'evento' },
  { key: 'ambiente-1-2v2',`],
  [`  const hit = loaded.find((a) => a.key === forced) ?? available.find((a) => a.key === preferred);`, `  // (08-12-2026) los mapas de EVENTOS no entran en ningún sorteo: solo salen cuando su partido los pide
  const hit = loaded.find((a) => a.key === forced) ?? available.find((a) => a.key === preferred) ?? loaded.find((a) => a.only === 'evento' && a.key === preferred);`],
  [`  night: { alley: 0x2a3c7a, near: 0x4f74c8, far: 0x33529e, light: 0xffd9a0 },
};`, `  night: { alley: 0x2a3c7a, near: 0x4f74c8, far: 0x33529e, light: 0xffd9a0 },
  // (08-12-2026, usuario) EVENTOS, CANCHA EXTREMA: basalto morado oscuro (el piso de la imagen es #2b2840), luz de lava y halo naranja en las
  // líneas; la lava de las baldosas (fx/LavaFx.ts) resalta encima
  volcano: { alley: 0x231d33, near: 0x4a3c66, far: 0x30264a, light: 0xff9a4a, halo: 0xff7a2a },
};`],
  [`function drawHard(g: Phaser.GameObjects.Graphics, C = HARD_COLORS.blue) {`, `function drawHard(g: Phaser.GameObjects.Graphics, C: { alley: number; near: number; far: number; light: number; halo?: number } = HARD_COLORS.blue) {`],
  [`  strokeLines(g, 11, 0x6fd0ff, 0.18);`, `  strokeLines(g, 11, C.halo ?? 0x6fd0ff, C.halo ? 0.3 : 0.18);`],
]);
edit('domain/eventosConfig.ts', [
  [`      name: 'LAVA',
      desc: 'Baldosas que se encienden y charcos de lava. Pisarlos te frena.',
      ambiente: 'ambiente-3',`, `      name: 'CANCHA EXTREMA',
      desc: 'Baldosas que se encienden y charcos de lava. Pisarlos te frena.',
      ambiente: 'ambiente-evento-1',`],
  [`  /** "N pelotas sin pisar lava": golpes tuyos seguidos */`, `  /** (08-12-2026, usuario) modos que aún no se juegan: salen en EVENTOS como PRÓXIMAMENTE */
  upcoming: [{ id: 'coop', name: 'COOPERATIVO', desc: 'Juega en equipo con un amigo.', color: 0x5aa8ff, css: '#9ccaff' }],

  /** "N pelotas sin pisar lava": golpes tuyos seguidos */`],
]);
