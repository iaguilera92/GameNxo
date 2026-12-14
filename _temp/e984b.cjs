const fs = require('fs');
const f = 'src/scenes/match/powers/ApocalipsisCtl.ts';
let s = fs.readFileSync(f, 'utf8');
const crlf = s.includes('\r\n');
const rep = (a, b) => { a = a.replace(/\r\n/g, '\n'); b = b.replace(/\r\n/g, '\n'); const re = new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\n/g, '\\r?\\n')); if (!re.test(s)) { console.error('NO: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(re, () => b); };
rep(`import { sfx } from '../../../fx/sfx';`, `import { sfx } from '../../../fx/sfx';
import { spritesIn } from '../../../fx/SmashCinematic';`);
rep(`  apocVictim: { a: Actor; until: number } | null = null;`, `  apocVictim: { a: Actor; until: number } | null = null;
  /** (cambio 984, usuario) sprites de la víctima en pausa mientras cae el meteorito (hasta el choque): quieta en su cuadro */
  private apocFrozen: Phaser.GameObjects.Sprite[] = [];
  /** (cambio 984) suelta la pausa de la víctima (choque, fin o corte de la ULTI) */
  apocUnfreeze() {
    for (const sp of this.apocFrozen) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    this.apocFrozen = [];
  }`);
rep(`        peakMs: plan.apoc!.peakMs,
      },`, `        peakMs: plan.apoc!.peakMs,
        // (cambio 984, usuario: "en el partido tiembla demasiado") el temblor en px, como en EN ACCIÓN: la intensidad de Phaser es px / tamaño
        // de la cámara (× zoom), cada empujón reinicia el anterior
        shake: (ms, px) => {
          const cam = this.m.cameras.main;
          const z = Math.max(0.05, cam.zoom);
          cam.shake(ms, new Phaser.Math.Vector2(px / Math.max(1, cam.width * z), px / Math.max(1, cam.height * z)), true);
        },
      },`);
rep(`          this.m.tweens.killTweensOf(V);
          V.ch.impactStun('inferno', stunMs, true);`, `          this.m.tweens.killTweensOf(V);
          this.apocUnfreeze(); // (cambio 984) vuelve a animarse con el aturdido
          V.ch.impactStun('inferno', stunMs, true);`);
rep(`    this.apoc?.update(t, dtMs);`, `    this.apoc?.update(t, dtMs);
    // (cambio 984, usuario: "mientras cae el meteorito el sprite del rival sigue animándose") hasta el choque la víctima queda en su cuadro
    if (!run.apocHit) {
      for (const sp of spritesIn(V.ch)) {
        if (!sp.anims?.isPlaying) continue;
        sp.anims.pause();
        this.apocFrozen.push(sp);
      }
    }`);
fs.writeFileSync(f, s);
const g = 'src/scenes/match/powers/LegendCtl.ts';
let t = fs.readFileSync(g, 'utf8');
const a = `      if (cancel || !run.finalFired) this.m.apoc?.destroy();`;
if (!t.includes(a)) { console.error('NO legend'); process.exit(1); }
t = t.replace(a, `      this.m.apocCtl.apocUnfreeze(); // (cambio 984) la víctima, si seguía en pausa (cortado antes del choque)
` + a);
fs.writeFileSync(g, t);
console.log('ok');


