import Phaser from 'phaser';
import { VIEW, project } from '../view/projection';
import { type FxStage, dust } from './defensiveFx';

/**
 * (12-12-2026) ALAS DE FUEGO: DEFENSIVO ÉPICO. Al personaje le salen dos alas de fuego que aletean mientras vuela en arco
 * hasta la pelota, suelta plumas / brasas encendidas por el camino y cae con una explosión de fuego. Lo usan el partido (usuario, rival
 * online) y la demostración de PERSONALIZAR / Tienda (fx/powerDemo.ts): se ve igual en los dos.
 *
 * `st` = la escena (o el escenario de la demo); las coordenadas de `ch` son las mismas del escenario (pantalla en el partido).
 */
export const WINGS = { airMin: 0.5, airMax: 0.8, height: 165 } as const;

const ADD = Phaser.BlendModes.ADD;
const rand = Phaser.Math.FloatBetween;

/** contorno de UN ala (lado derecho, hombro en 0,0; unidades del personaje de alto 150) */
const WING: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [16, -22], [38, -46], [66, -66], [96, -78], [118, -80], [104, -62], [116, -54], [96, -42], [108, -32], [84, -24], [94, -12], [66, -8], [72, 4], [40, 2], [18, 6],
];
/** (10-12-2026, usuario: "que se noten más las alas") envergadura x1,3 y una capa de resplandor más; contorno claro en la capa principal */
const WING_SCALE = 1.3;
const LAYERS: ReadonlyArray<readonly [number, number, number]> = [
  // [escala, color, alfa]: de afuera (rojo anaranjado) hacia adentro (amarillo casi blanco)
  [1.32, 0xff2a00, 0.24], // resplandor exterior
  [1.12, 0xff3c0a, 0.55],
  [1, 0xff7a1a, 0.78],
  [0.74, 0xffb030, 0.88],
  [0.46, 0xffe68a, 0.95],
];

type WingActor = Phaser.GameObjects.Container;

export class FireWings {
  private readonly g: Phaser.GameObjects.Graphics;
  private t = 0;
  private emberAt = 0;
  private dead = false;
  get isDone() {
    return this.dead;
  }

  /** `front`: delante del cuerpo (personaje de ESPALDAS: tú y tu compañero; si no, el cuerpo tapaba las alas). De frente (el rival), detrás */
  constructor(private readonly st: FxStage, private readonly ch: WingActor, private readonly front = false) {
    this.g = st.add.graphics().setBlendMode(ADD);
    this.g.setScale(0.2);
    st.tweens.add({ targets: this.g, scale: 1, duration: 160, ease: 'Back.easeOut' });
  }

  /** dibuja las alas sobre la espalda de `ch` (llamar cada fotograma; dt en s) */
  update(dt: number) {
    if (this.dead) return;
    if (!this.ch.active) return this.stop();
    this.t += dt;
    const k = Math.abs(this.ch.scaleY) || 1;
    const x = this.ch.x;
    const y = this.ch.y - 98 * k;
    this.g.setPosition(x, y).setDepth(this.ch.depth + (this.front ? 0.5 : -0.5));
    this.g.clear();
    // aleteo: rápido y amplio (sube / baja), con un temblor de llama
    const flap = Math.sin(this.t * 17);
    const ang = -0.15 + flap * 0.55;
    const sy = 0.78 + flap * 0.22;
    for (const side of [-1, 1]) {
      for (const [sc, col, al] of LAYERS) {
        const pts = WING.map(([px, py]) => {
          const jx = px + Math.sin(this.t * 40 + py) * 2.2;
          const jy = py + Math.cos(this.t * 33 + px) * 2.2;
          const rx = jx * Math.cos(ang) - jy * Math.sin(ang);
          const ry = (jx * Math.sin(ang) + jy * Math.cos(ang)) * sy;
          return { x: side * rx * sc * k * WING_SCALE, y: ry * sc * k * WING_SCALE };
        });
        this.g.fillStyle(col, al * (0.85 + Math.random() * 0.15)).fillPoints(pts, true);
        if (sc === 1) this.g.lineStyle(2.5 * k, 0xfff2c0, 0.75).strokePoints(pts, true, true); // contorno: el ala se lee contra cualquier cancha
      }
    }
    // brillo del hombro (de donde nacen las alas)
    this.g.fillStyle(0xfff2c0, 0.9).fillCircle(0, 0, 11 * k);
    // plumas / brasas que caen por el camino
    this.emberAt += dt;
    while (this.emberAt > 0.03) {
      this.emberAt -= 0.03;
      this.ember(x, y, k);
    }
  }

  private ember(x: number, y: number, k: number) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const ex = x + side * rand(20, 130) * k;
    const ey = y + rand(-60, 10) * k;
    const feather = Math.random() < 0.4;
    const col = Math.random() < 0.5 ? 0xff8a1f : 0xffd24a;
    const o = feather
      ? this.st.add.ellipse(ex, ey, 14 * k, 5 * k, col, 0.95).setRotation(rand(-1, 1))
      : this.st.add.circle(ex, ey, rand(2, 4.5) * k, col, 0.95);
    o.setBlendMode(ADD).setDepth(this.ch.depth + (this.front ? 0.4 : -0.6));
    this.st.tweens.add({ targets: o, x: ex + rand(-18, 18) * k, y: ey + rand(30, 70) * k, angle: feather ? rand(-120, 120) : 0, scale: 0.2, alpha: 0, duration: rand(380, 620), ease: 'Sine.easeIn', onComplete: () => o.destroy() });
  }

  /** las alas se cierran en un estallido de chispas */
  stop() {
    if (this.dead) return;
    this.dead = true;
    const g = this.g;
    this.st.tweens.add({ targets: g, scale: 0.1, alpha: 0, duration: 160, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
  }
}

/** Despegue: anillo de fuego en el suelo, columna de llama y polvo. Coordenadas de CANCHA. */
export function wingsTakeoff(st: FxStage, x: number, y: number) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  dust(st, x, y);
  for (const [d, col] of [[0, 0xffe0a0], [70, 0xff5a14]] as const) {
    const ring = st.add.ellipse(p.sx, p.sy, 80 * k, 26 * k).setStrokeStyle(6 * k, col, 0.95).setDepth(p.sy - 0.5).setBlendMode(ADD).setAlpha(0);
    st.tweens.add({ targets: ring, scale: 3, alpha: { from: 0.95, to: 0 }, delay: d, duration: 360, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
  }
  const col = st.add.rectangle(p.sx, p.sy - 60 * k, 34 * k, 120 * k, 0xff9a3d, 0.6).setDepth(p.sy + 1).setBlendMode(ADD);
  st.tweens.add({ targets: col, scaleX: 0.2, scaleY: 1.8, y: col.y - 50 * k, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => col.destroy() });
}

/** Caída: explosión de fuego (destello, anillos, llamas que suben y chispas) en el punto. Coordenadas de CANCHA. */
export function wingsLand(st: FxStage, x: number, y: number) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  dust(st, x, y);
  const flash = st.add.ellipse(p.sx, p.sy, 90 * k, 30 * k, 0xffe0a0, 0.95).setDepth(p.sy + 2).setBlendMode(ADD);
  st.tweens.add({ targets: flash, scaleX: 3.4, scaleY: 2.6, alpha: 0, duration: 240, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
  for (const [d, c] of [[0, 0xffffff], [60, 0xffa020], [130, 0xff3c0a]] as const) {
    const ring = st.add.ellipse(p.sx, p.sy, 90 * k, 30 * k).setStrokeStyle(7 * k, c, 0.95).setDepth(p.sy - 0.5).setBlendMode(ADD).setAlpha(0);
    st.tweens.add({ targets: ring, scale: 3.6, alpha: { from: 0.95, to: 0 }, delay: d, duration: 460, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
  }
  // lenguas de fuego que suben alrededor
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const fx = p.sx + Math.cos(a) * 46 * k;
    const fy = p.sy + Math.sin(a) * 16 * k;
    const fl = st.add.ellipse(fx, fy, 18 * k, 34 * k, i % 2 ? 0xff7a1a : 0xffc040, 0.9).setOrigin(0.5, 1).setDepth(p.sy + (Math.sin(a) > 0 ? 1 : -1)).setBlendMode(ADD);
    st.tweens.add({ targets: fl, scaleY: rand(1.8, 2.8), scaleX: 0.4, alpha: 0, delay: rand(0, 80), duration: rand(320, 480), ease: 'Quad.easeOut', onComplete: () => fl.destroy() });
  }
  for (let i = 0; i < 16; i++) {
    const a = rand(-Math.PI, 0);
    const sp = rand(60, 150) * k;
    const s = st.add.circle(p.sx, p.sy - 10 * k, rand(2, 4) * k, Math.random() < 0.5 ? 0xffd24a : 0xff6a1a, 1).setDepth(p.sy + 2).setBlendMode(ADD);
    st.tweens.add({ targets: s, x: p.sx + Math.cos(a) * sp, y: p.sy - 10 * k + Math.sin(a) * sp * 0.7, alpha: 0, scale: 0.3, duration: rand(380, 620), ease: 'Quad.easeOut', onComplete: () => s.destroy() });
  }
}

/**
 * Partido: alas que se dibujan solas cada fotograma (después de colocar a los personajes) durante `ms` y luego se cierran.
 * `stop()` las cierra antes (punto terminado, golpe).
 */
export function attachFireWings(scene: Phaser.Scene, ch: WingActor, ms: number, front = false): FireWings {
  const w = new FireWings(scene, ch, front);
  let left = ms;
  const tick = (_t: number, delta: number) => {
    w.update(delta / 1000);
    left -= delta;
    if (left <= 0 || w.isDone) end();
  };
  const end = () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
    w.stop();
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, end);
  return w;
}
