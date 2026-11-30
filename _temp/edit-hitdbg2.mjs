import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/fx/hitDebug.ts';
let s = fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n');
const a = s.indexOf(' * Cabeza de la raqueta en el frame de impacto');
const b = s.indexOf('export type HitWho');
const start = s.lastIndexOf('/**', a);
s = s.slice(0, start) + `/**
 * Cabeza de la raqueta en el frame de impacto, MEDIDA A OJO sobre las tiras (las hojas no traen el punto de contacto):
 * fracciones del alto de pie de la hoja (\`standHeight\`) desde los pies; \`dx\` + = derecha de la pantalla. \`side\` = 'facing'
 * multiplica dx por el lado elegido (de espaldas la derecha va a la derecha y el revés a la izquierda); 'fixed' = el dibujo
 * tiene la raqueta siempre en ese lado. Medidas: mai-v2 (espaldas) y nxo-front-v2 / mat-front-v2 (frente), cuadro con el
 * destello (índice 5). Lo exacto es dar el punto por clip desde build-moves (propuesta P1 de docs/ANALISIS-PRECISION-GOLPES.md).
 */
type Spot = { dx: number; z: number; side: 'facing' | 'fixed' };
const CONTACT_BACK: Record<string, Spot> = {
  forehand: { dx: 0.35, z: 0.63, side: 'facing' },
  backhand: { dx: 0.31, z: 0.79, side: 'facing' },
  volley: { dx: 0.3, z: 0.6, side: 'facing' },
  smash: { dx: 0.1, z: 1.0, side: 'facing' },
  serve: { dx: 0.15, z: 1.05, side: 'fixed' },
  inferno: { dx: 0.3, z: 0.6, side: 'facing' },
  dive: { dx: 0.5, z: 0.2, side: 'facing' },
  other: { dx: 0.3, z: 0.6, side: 'facing' },
};
/** De frente (rival): la derecha Y el revés tocan la pelota a la IZQUIERDA de la pantalla (su mano derecha), con cualquier facing. */
const CONTACT_FRONT: Record<string, Spot> = {
  ...CONTACT_BACK,
  forehand: { dx: -0.27, z: 0.66, side: 'fixed' },
  backhand: { dx: -0.32, z: 0.66, side: 'fixed' },
  serve: { dx: 0.1, z: 1.05, side: 'fixed' },
};
export const CONTACT = { back: CONTACT_BACK, front: CONTACT_FRONT };

` + s.slice(b);
s = s.replace(/    const tbl = a\.dir > 0[\s\S]*?const ry = ch\.y - c\.z \* Math\.abs\(ch\.scaleY \|\| k\);\n/, `    const tbl = a.dir > 0 ? CONTACT.back : CONTACT.front;
    const c = tbl[rec.clip] ?? tbl.other;
    const dx = c.side === 'facing' ? c.dx * ch.facing : c.dx;
    const pt = ch.debugPoint(dx, c.z) ?? { x: ch.x + dx * 150 * ch.scaleX, y: ch.y - c.z * 150 * ch.scaleY };
    const rx = pt.x;
    const ry = pt.y;
    const sideX = Math.sign(dx) || 1;
    rec.racketScreen = sideX;
    rec.sideOk = rec.centered || sideX === rec.ballSide;
`);
s = s.replace(/    rec\.dz = r1\(c\.z \* U_Z \+ \(a\.lift \?\? 0\) - p\.bz\);\n/, `    // altura de la raqueta en z de cancha: la de la pelota que se ve en ese punto de la pantalla (misma profundidad)
    rec.dz = r1((b.y - ry) / zPx(this.scene, a));
`);
if (!s.includes('const pt = ch.debugPoint') || !s.includes('zPx(this.scene')) throw new Error('no');
s = s.replace("function r1(v: number) {", `/** px de mundo por unidad z de cancha a la profundidad del personaje (VIEW.Z_K × escala de perspectiva) */
function zPx(_scene: Phaser.Scene, a: HitActor) {
  return 0.75 * ((a.ch.scaleX || 0.58) / 0.58);
}

function r1(v: number) {`);
fs.writeFileSync(F, s.replace(/\n/g, '\r\n'));
console.log('ok');
