const fs = require('fs');
const f = 'src/fx/apocalipsisCine.ts';
let s = fs.readFileSync(f, 'utf8');
const crlf = s.includes('\r\n'); const rep = (a, b) => { if (crlf) { a = a.replace(/\r?\n/g, '\r\n'); b = b.replace(/\r?\n/g, '\r\n'); } if (!s.includes(a)) { console.error('NO: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, b); };
rep(`  impactFxMs: 1700,`, `  impactFxMs: 1700,
  /** (cambio 984, usuario) temblor en px de pantalla (EN ACCIÓN y partido): el golpe al cielo, la caída (de poco a mucho), el último medio
   *  segundo antes del choque (nearTMs, más fuerte) y el choque (más que eso), que se apaga con sus empujones */
  shakePx: { sky: 8, fallFrom: 1.6, fallTo: 9.6, preFrom: 3.2, preTo: 10, nearT: 5, impact: 18, kickFrom: 16, kickTo: 4 },
  nearTMs: 500,`);
rep(`  /** impacto y máximo de la explosión en ms del guion (plan.apoc) */`, `  /**
   * (cambio 984) temblor de \`px\` píxeles de pantalla durante \`ms\`. El partido lo pasa (cámara de Phaser: intensidad = px / tamaño); sin él, el
   * de la cámara de EN ACCIÓN (px / 400)
   */
  shake?: (ms: number, px: number, force: boolean) => void;
  /** impacto y máximo de la explosión en ms del guion (plan.apoc) */`);
rep(`  /** Un cuadro. \`t\` = ms del guion`, `  /** (cambio 984) temblor en px de pantalla (ver ApocTarget.shake) */
  private shake(ms: number, px: number, force = false) {
    if (this.tg.shake) this.tg.shake(ms, px, force);
    else this.scene.cameras.main.shake(ms, px / 400, force);
  }

  /** Un cuadro. \`t\` = ms del guion`);
rep(`    cam.shake(380, 0.02); // (14-12-2026) más fuerte (antes 220 ms, 0,012)`, `    this.shake(380, APOC.shakePx.sky); // (14-12-2026) más fuerte (antes 220 ms, 0,012) // (cambio 984) en px`);
rep(`      const kEnd = left < AP.preShakeMs ? 1 - left / AP.preShakeMs : 0;
      cam.shake(110, 0.008 + 0.022 * kAll + 0.045 * kEnd * kEnd);`, `      // (cambio 984, usuario) en EN ACCIÓN tiembla un poco más el último medio segundo antes del choque (nearTMs)
      const kNear = left < APOC.nearTMs ? 1 - left / APOC.nearTMs : 0;
      const P = APOC.shakePx;
      this.shake(110, P.preFrom + (P.preTo - P.preFrom) * kAll + P.nearT * kNear);`);
rep(`      cam.shake(160, 0.004 + 0.02 * g);`, `      this.shake(160, APOC.shakePx.fallFrom + (APOC.shakePx.fallTo - APOC.shakePx.fallFrom) * g);`);
rep(`    cam.shake(APOC.impactShakeMs, 0.22, true);`, `    this.shake(APOC.impactShakeMs, APOC.shakePx.impact, true); // (cambio 984) en px: más que el de antes del choque`);
rep(`    (s.cameras as Partial<Phaser.Cameras.Scene2D.CameraManager>).getCamera?.('ui')?.shake(APOC.impactShakeMs, 0.08);`, `    const uiCam = (s.cameras as Partial<Phaser.Cameras.Scene2D.CameraManager>).getCamera?.('ui');
    uiCam?.shake(APOC.impactShakeMs, (APOC.shakePx.impact * 0.4) / Math.max(1, uiCam.width)); // (cambio 984) en px (antes 0,08 del ancho)`);
rep(`      s.cameras.main.shake(140, 0.16 * (1 - e / APOC.impactShakeMs) + 0.03);`, `      this.shake(140, APOC.shakePx.kickTo + (APOC.shakePx.kickFrom - APOC.shakePx.kickTo) * (1 - e / APOC.impactShakeMs));`);
// rayos de pantalla: desde la MITAD de la caída, pocos; el último medio segundo, los de antes
rep(`    const from = AP.fallAt;
    const to = this.tg.impactMs + APOC.impactFxMs;`, `    // (cambio 984, usuario) al empezar a caer, pocos rayos y casi todos en la nube (tickBolts); desde la MITAD de la caída, por toda la pantalla
    // (pocos) y el último medio segundo antes del choque (nearTMs, cuando más tiembla), los de antes
    const from = AP.fallAt + AP.fallMs / 2;
    const to = this.tg.impactMs + APOC.impactFxMs;`);
rep(`      this.nextScreenBolt = t + rnd(80, 140);
      const n = (after ? 2 : 1 + Math.round(1.5 * fallK)) + (Math.random() < 0.5 ? 1 : 0);`, `      const near = after || this.tg.impactMs - t < APOC.nearTMs;
      this.nextScreenBolt = t + (near ? rnd(80, 140) : rnd(220, 360));
      const n = near ? 2 + (Math.random() < 0.5 ? 1 : 0) : 1;`);
rep(`    const x1 = vertical ? x0 + rnd(-0.25, 0.25) * v.width : x0 === v.x ? v.x + rnd(0.45, 0.95) * v.width : v.x + rnd(0.05, 0.55) * v.width;
    const y1 = vertical ? (fromBottom ? y0 - rnd(0.35, 0.7) * v.height : Math.min(v.y + v.height, y0 + rnd(0.45, 0.9) * v.height)) : y0 + rnd(-0.2, 0.2) * v.height;`, `    // (cambio 984, usuario: "que no se vean tan largos") ~la mitad de largo que antes
    const x1 = vertical ? x0 + rnd(-0.14, 0.14) * v.width : x0 === v.x ? v.x + rnd(0.22, 0.5) * v.width : v.x + v.width - rnd(0.22, 0.5) * v.width;
    const y1 = vertical ? (fromBottom ? y0 - rnd(0.18, 0.35) * v.height : Math.min(v.y + v.height, y0 + rnd(0.22, 0.45) * v.height)) : y0 + rnd(-0.1, 0.1) * v.height;`);
fs.writeFileSync(f, s);
console.log('ok');

