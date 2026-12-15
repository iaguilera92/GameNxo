import Phaser from 'phaser';

/**
 * (14-12-2026, rendimiento: prueba de la ULTI METEORO) CHISPAS, BRASAS y HUMO del APOCALIPSIS (fx/apocalipsisCine.ts) con UN emisor de
 * partículas por capa, en vez de un círculo / elipse / rectángulo + su tween por chispa (la prueba contó ~850 objetos creados y destruidos
 * en 9 s de guion: ~95 por segundo, y cada uno con su tween; eso daba tirones por la recolección de basura).
 *
 * Cada `spawn` reproduce lo que hacía su tween: va de (x, y) a (tx, ty) en `life` ms con la misma curva (`ease`), el tamaño pasa de `r`
 * a `r * scaleEnd` y el alfa de `alpha` a 0. Las elipses se hacen con `sx` / `sy` (proporción) y los rectángulos rotados con la textura
 * cuadrada (`square`) y `rot` (radianes). Sin preFX ni postFX.
 *
 * Usa: el partido (tú y el rival online) y EN ACCIÓN (PERSONALIZAR / Tienda): todos dibujan la misma cinemática.
 */
const DOT = 'apoc-spark-dot';
const SQUARE = 'apoc-spark-square';
/** (14-12-2026) estrella de 4 puntas (radio interior 1/3 del exterior): las chispas de los impactos de las ULTIS (elementImpactFx.burstSparks) */
const STAR = 'apoc-spark-star';
const STAR_R = 16;
/** radio de la textura del punto (px): el tamaño pedido `r` se divide por esto */
const DOT_R = 16;
/** lado de la textura cuadrada (px) */
const SQ = 8;

export type SparkEase = 'linear' | 'quadOut' | 'quadIn' | 'cubicOut' | 'sineOut' | 'sineIn';
/** fracción del recorrido / del cambio de tamaño a `u` (0..1) para cada curva (las mismas del tween de antes) */
const EASE: Record<SparkEase, (u: number) => number> = {
  linear: (u) => u,
  quadOut: (u) => 1 - (1 - u) * (1 - u),
  quadIn: (u) => u * u,
  cubicOut: (u) => 1 - (1 - u) ** 3,
  sineOut: (u) => Math.sin((u * Math.PI) / 2),
  sineIn: (u) => 1 - Math.cos((u * Math.PI) / 2),
};

export interface SparkOpts {
  /** destino (fin de la vida) */
  tx: number;
  ty: number;
  /** radio inicial (px del mundo); en el rectángulo, la mitad de su largo */
  r: number;
  /** tamaño al final, en veces el inicial */
  scaleEnd: number;
  life: number;
  color: number;
  /** alfa inicial (va a 0) */
  alpha?: number;
  ease?: SparkEase;
  /** proporción ancho / alto (elipse o rectángulo): 1 = círculo */
  sx?: number;
  sy?: number;
  /** giro (radianes; rectángulos) */
  rot?: number;
  /** grados que gira durante su vida (con la misma curva) */
  spin?: number;
}

type P = Phaser.GameObjects.Particles.Particle & { r0: number; spin: number; s0x: number; s0y: number; a0: number; k1: number; x0: number; y0: number; dx: number; dy: number; ez: (u: number) => number };

function ensureTextures(scene: Phaser.Scene) {
  if (!scene.textures.exists(DOT)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillCircle(DOT_R, DOT_R, DOT_R);
    g.generateTexture(DOT, DOT_R * 2, DOT_R * 2);
    g.destroy();
  }
  if (!scene.textures.exists(STAR)) {
    const g = scene.make.graphics({}, false);
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const r = i % 2 ? STAR_R / 3 : STAR_R;
      pts.push({ x: STAR_R + Math.cos(a) * r, y: STAR_R + Math.sin(a) * r });
    }
    g.fillStyle(0xffffff, 1).fillPoints(pts, true);
    g.generateTexture(STAR, STAR_R * 2, STAR_R * 2);
    g.destroy();
  }
  if (!scene.textures.exists(SQUARE)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, SQ, SQ);
    g.generateTexture(SQUARE, SQ, SQ);
    g.destroy();
  }
}

/** Una capa de chispas (una profundidad y un modo de mezcla). */
export class SparkLayer {
  private em: Phaser.GameObjects.Particles.ParticleEmitter;
  private n: Required<SparkOpts> = { tx: 0, ty: 0, r: 1, scaleEnd: 1, life: 500, color: 0xffffff, alpha: 1, ease: 'linear', sx: 1, sy: 1, rot: 0, spin: 0 };
  private retired = false;

  /** shape: true = cuadrado (rectángulos), 'star' = estrella de 4 puntas, false = punto redondo */
  constructor(private readonly scene: Phaser.Scene, depth: number, add: boolean, shape: boolean | 'star' = false) {
    ensureTextures(scene);
    const n = () => this.n;
    const square = shape === true;
    const base = square ? SQ / 2 : shape === 'star' ? STAR_R : DOT_R;
    // la posición la lleva onUpdate (x0 + dx · curva): sin velocidad propia del emisor
    this.em = scene.add.particles(0, 0, square ? SQUARE : shape === 'star' ? STAR : DOT, {
      emitting: false,
      frequency: -1,
      speedX: 0,
      speedY: 0,
      // lifespan se calcula después de colocar la partícula en (x, y): ahí se guarda su recorrido y su curva
      lifespan: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
          const q = p as P;
          const o = n();
          q.ez = EASE[o.ease];
          q.x0 = q.x;
          q.y0 = q.y;
          q.dx = o.tx - q.x;
          q.dy = o.ty - q.y;
          return o.life;
        },
      },
      x: { onEmit: () => 0, onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => { const q = p as P; return q.x0 + q.dx * q.ez(t); } },
      y: { onEmit: () => 0, onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => { const q = p as P; return q.y0 + q.dy * q.ez(t); } },
      scaleX: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
          const q = p as P;
          const o = n();
          q.s0x = (o.r * o.sx) / base;
          q.s0y = (o.r * o.sy) / base;
          q.k1 = o.scaleEnd;
          return q.s0x;
        },
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => {
          const q = p as P;
          return q.s0x * (1 + (q.k1 - 1) * q.ez(t));
        },
      },
      scaleY: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => (p as P).s0y,
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => {
          const q = p as P;
          return q.s0y * (1 + (q.k1 - 1) * q.ez(t));
        },
      },
      rotate: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
          const q = p as P;
          q.r0 = Phaser.Math.RadToDeg(n().rot);
          q.spin = n().spin;
          return q.r0;
        },
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => {
          const q = p as P;
          return q.spin ? q.r0 + q.spin * q.ez(t) : q.r0;
        },
      },
      alpha: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
          const q = p as P;
          q.a0 = n().alpha;
          return q.a0;
        },
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => {
          const q = p as P;
          return q.a0 * (1 - q.ez(t));
        },
      },
      tint: { onEmit: () => n().color },
      blendMode: add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
    });
    this.em.setDepth(depth);
  }

  /** Una chispa en (x, y) (mundo). */
  spawn(x: number, y: number, o: SparkOpts) {
    if (this.retired || !this.em.active) return;
    const n = this.n;
    n.tx = o.tx;
    n.ty = o.ty;
    n.r = o.r;
    n.scaleEnd = o.scaleEnd;
    n.life = Math.max(16, o.life);
    n.color = o.color;
    n.alpha = o.alpha ?? 1;
    n.ease = o.ease ?? 'linear';
    n.sx = o.sx ?? 1;
    n.sy = o.sy ?? 1;
    n.rot = o.rot ?? 0;
    n.spin = o.spin ?? 0;
    this.em.emitParticleAt(x, y, 1);
  }

  /** ¿sigue viva? (la escena no la destruyó) */
  get alive() {
    return !this.retired && this.em.active;
  }

  setDepth(d: number) {
    if (this.em.active) this.em.setDepth(d);
  }

  /** No salen más; las que ya salieron terminan su vida y luego se borra la capa (`ms` = la vida más larga). */
  retire(ms = 1600) {
    if (this.retired) return;
    this.retired = true;
    const em = this.em;
    if (!em.active) return;
    this.scene.time.delayedCall(ms, () => em.active && em.destroy());
  }

  /** Fuera ya, con lo que quede en pantalla. */
  destroy() {
    this.retired = true;
    if (this.em.active) this.em.destroy();
  }
}

/**
 * (14-12-2026, rendimiento) capas COMPARTIDAS de una escena (una por forma, mezcla y profundidad): los efectos sueltos que se llaman muchas veces
 * (las chispas de cada impacto de ULTI) reusan la misma en vez de crear figuras. Se borran con la escena (o con el escenario de la demostración: live las rehace).
 */
const shared = new WeakMap<Phaser.Scene, Map<string, SparkLayer>>();
export function sharedSparks(scene: Phaser.Scene, depth: number, add: boolean, shape: boolean | 'star' = false): SparkLayer {
  let m = shared.get(scene);
  if (!m) {
    m = new Map();
    shared.set(scene, m);
  }
  const key = `${depth}|${add}|${shape}`;
  let l = m.get(key);
  if (!l || !l.alive) {
    l = new SparkLayer(scene, depth, add, shape);
    m.set(key, l);
  }
  return l;
}
