import Phaser from 'phaser';
import type { FxElement } from './InfernoFx';
import { shapeDisc, shapeRing } from './shapeTex';
import { ballSpray } from './barrageFx';

/** Colores del choque de una pelota con poder según su elemento (destello y onda). */
const POWER_WALL: Record<FxElement, { hot: number; ring: number }> = {
  default: { hot: 0xfffbea, ring: 0xffc94a }, // (24-11-2026) DEFAULT (ESPECIAL y ULTI): blanco y dorado
  fire: { hot: 0xffb347, ring: 0xff7a1e },
  apocalipsis: { hot: 0xff7a3a, ring: 0xd8160a }, // (13-12-2026) APOCALIPSIS
  ice: { hot: 0xbff0ff, ring: 0x4aa8ff },
  wind: { hot: 0xd8ffe0, ring: 0x3fd68a },
  lightning: { hot: 0xfff36b, ring: 0x3a7bff },
  helicopter: { hot: 0xfff36b, ring: 0x3a7bff },
  tulip: { hot: 0xffd0e6, ring: 0xff6fae },
  shadow: { hot: 0xd0a8ff, ring: 0x7a2fd6 },
  light: { hot: 0xffffff, ring: 0xfff0b0 },
  ultra: { hot: 0xffffff, ring: 0x9cf5d8 }, // (17-11-2026) ULTRA EFECTO: aire blanco y menta
  acid: { hot: 0xd6ff9a, ring: 0x7dff2e },
  barrage: { hot: 0xfbffe0, ring: 0xd8ff3a }, // (17-11-2026) RÁFAGA: amarillo lima
  energy: { hot: 0xffffff, ring: 0x5fe8ff }, // (17-11-2026) BOLA DE ENERGÍA: blanco y celeste
  hurricane: { hot: 0xfff6b0, ring: 0xffd23f }, // (17-11-2026) HURACÁN: amarillo y viento
  comet: { hot: 0xeaf4ff, ring: 0x2f6bff }, // (17-11-2026) COMETA: azul y blanco
  prism: { hot: 0xf8ebff, ring: 0xac6cff },
  paint: { hot: 0xffe05d, ring: 0xff3e9b },
  dragon: { hot: 0xffd23f, ring: 0xd6201e }, // (18-11-2026) DRAGÓN: rojo y dorado (con las brasas del fuego)
  kraken: { hot: 0xdbffff, ring: 0x16cbea },
  lava: { hot: 0xfff06a, ring: 0xff5a1a }, // (09-12-2026) LAVA
  pixel: { hot: 0xffe14a, ring: 0xff3bd0 }, // (10-12-2026) PIXEL
  girasol: { hot: 0xffe879, ring: 0xe9ae28 },
};

/**
 * Impacto de la pelota contra la pared del fondo (todo por código, sin sprites):
 *  - muro acolchado: destello, onda, chispas, marca en la pared que se desvanece, golpe seco y temblor leve;
 *  - valla de malla: ondas finas y vibración metálica (más suave);
 *  - pelota de fuego (SMASH / INFERNO): tonos naranjas, más chispas y algo más de temblor.
 * Cada objeto se destruye al acabar su animación; `count` dice cuántos quedan vivos.
 */
export class WallFx {
  private live = new Set<Phaser.GameObjects.GameObject>();
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  get count() {
    return this.live.size;
  }

  /**
   * (x, y) de pantalla del contacto; k = escala de perspectiva en la pared; depth = por delante de la pared.
   * `el`: poder de la bola que choca (ESPECIAL o ULTI): sus colores y su choque propio (elementHit).
   */
  impact(kind: 'pad' | 'fence', x: number, y: number, k: number, depth: number, power: boolean, el: FxElement = 'fire') {
    const sc = this.scene;
    const hot = power ? POWER_WALL[el].hot : 0xffffff;
    const ring = power ? POWER_WALL[el].ring : kind === 'pad' ? 0xffe066 : 0xbfe8ff;
    if (kind === 'pad') {
      // marca del golpe en la pared (se queda un momento)
      const mark = sc.add.ellipse(x, y + 2 * k, 30 * k, 22 * k, 0x0a1638, 0.45).setDepth(1.5); // marca (sombra) pegada a la pared: SIEMPRE detrás de los personajes y la pelota
      this.fade(mark, { alpha: 0 }, 300, 900);
      // (02-12-2026, rendimiento) destello, aro y chispas con formas cacheadas (imágenes); escalas relativas a la base
      const flash = shapeDisc(sc, x, y, 14 * k, hot, 0.95).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
      this.fade(flash, { scale: flash.scale * (power ? 2.6 : 1.9), alpha: 0 }, 180);
      const r = shapeRing(sc, x, y, 12 * k, (power ? 6 : 4) * k, ring).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
      this.fade(r, { scale: r.scale * (power ? 4.2 : 3.2), alpha: 0 }, power ? 340 : 260);
      const n = power ? 12 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const d = (power ? 70 : 46) * k * (0.6 + Math.random() * 0.6);
        const p = shapeDisc(sc, x, y, (power ? 4 : 3) * k, i % 2 ? ring : hot, 1).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
        this.fade(p, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, scale: p.scale * 0.2, alpha: 0 }, 240 + Math.random() * 120);
      }
      // (21-11-2026, usuario) el ESPECIAL (y la ULTI) dejan en el muro una MARCA DE IMPACTO con los colores de su poder (no destructiva: sin grietas ni escombros)
      if (power) this.impactMark(x, y, k, hot, ring);
      sc.cameras.main.shake(power ? 140 : 90, power ? 0.009 : 0.004);
    } else {
      // valla: la malla vibra (ondas finas) y unas chispas pequeñas
      for (const [size, delay] of [[2.4, 0], [3.6, 70]] as const) {
        const e = shapeRing(sc, x, y, 13 * k, 2 * k, ring, 0.9, 9 * k).setDepth(depth + 1);
        this.fade(e, { scaleX: e.scaleX * size, scaleY: e.scaleY * size, alpha: 0 }, 300, delay);
      }
      for (let i = 0; i < 5; i++) {
        const p = shapeDisc(sc, x, y, 2.5 * k, hot, 1).setDepth(depth + 1);
        this.fade(p, { x: x + (Math.random() - 0.5) * 50 * k, y: y + Math.random() * 30 * k, alpha: 0 }, 260);
      }
      sc.cameras.main.shake(60, power ? 0.006 : 0.002);
    }
    // bola con poder: además de sus colores, el choque propio de su elemento (hielo, rayo, viento, tulipán)
    if (power) this.elementHit(el, x, y, k, depth);
    wallSound(sc, kind, power);
    if (power) elementSound(sc, el);
  }

  /**
   * MARCA DE IMPACTO del ESPECIAL en el muro: una mancha de pintura / sello en forma de salpicadura (borde del color del poder, centro más claro y unas
   * gotitas alrededor) sobre un halo oscuro suave. Aparece con un golpe (entra más grande y se asienta), se queda ~2,5 s y se desvanece. Va pegada a la
   * pared (por detrás de personajes y pelota); es solo una marca: nada de grietas ni trozos que saltan. `clear()` la quita al acabar el punto.
   */
  private impactMark(x: number, y: number, k: number, hot: number, ring: number) {
    const sc = this.scene;
    const R = (a: number, b: number) => a + Math.random() * (b - a);
    const g = sc.add.graphics({ x, y }).setDepth(1.55);
    // halo oscuro suave (la pared "se ensucia" un poco)
    g.fillStyle(0x000000, 0.2).fillEllipse(0, 2 * k, 62 * k, 44 * k);
    // salpicadura: 14 puntas irregulares (largas y cortas alternadas), algo achatada
    const splat = (scale: number) => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = (i % 2 ? R(9, 13) : R(17, 25)) * k * scale;
        pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.78 });
      }
      return pts;
    };
    g.fillStyle(ring, 0.55).fillPoints(splat(1), true);
    g.lineStyle(2 * k, ring, 0.7).strokePoints(splat(1), true, true);
    g.fillStyle(hot, 0.75).fillPoints(splat(0.55), true);
    // gotitas alrededor
    for (let i = 0; i < 6; i++) {
      const a = R(0, Math.PI * 2);
      const d = R(26, 38) * k;
      g.fillStyle(i % 2 ? ring : hot, 0.65).fillCircle(Math.cos(a) * d, Math.sin(a) * d * 0.78, R(1.8, 3.2) * k);
    }
    this.live.add(g);
    g.setAlpha(0).setScale(1.6);
    sc.tweens.add({ targets: g, alpha: 1, scale: 1, duration: 130, ease: 'Back.easeOut' });
    this.fade(g, { alpha: 0 }, 1400, 2500);
  }

  /**
   * Choque propio de cada poder contra la pared o la valla (ESPECIAL o ULTI):
   *   fuego    brasas que suben (además de las chispas naranjas de siempre)
   *   hielo    esquirlas de cristal que saltan + escarcha que queda pegada un momento
   *   rayo     descarga en zigzag que recorre la pared y parpadea
   *   viento   remolino que se abre + hojas y ráfagas a los lados
   *   tulipán  pétalos que caen
   *   sombra   jirones negros con borde morado que suben (17-11-2026)
   */
  private elementHit(el: FxElement, x: number, y: number, k: number, depth: number) {
    const sc = this.scene;
    const ADD = Phaser.BlendModes.ADD;
    const R = (a: number, b: number) => a + Math.random() * (b - a);
    if (el === 'ice') {
      const frost = sc.add.ellipse(x, y, 60 * k, 40 * k, 0xbff0ff, 0.45).setDepth(1.6).setBlendMode(ADD);
      this.fade(frost, { alpha: 0, scale: 1.3 }, 700, 500);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + R(-0.2, 0.2);
        const d = R(40, 90) * k;
        const L = R(9, 16) * k;
        const W = R(3, 5) * k;
        const sh = sc.add.polygon(x, y, [W / 2, 0, W, L / 2, W / 2, L, 0, L / 2], i % 3 ? 0xbff0ff : 0xffffff, 1).setRotation(a + Math.PI / 2).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(sh, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7 + 20 * k, rotation: sh.rotation + R(-1.5, 1.5), alpha: 0 }, R(320, 520));
      }
      const flake = sc.add.star(x, y, 6, 4 * k, 22 * k, 0xffffff, 0.9).setDepth(depth + 2).setBlendMode(ADD).setScale(0.3);
      this.fade(flake, { scale: 1.4, angle: 30, alpha: 0 }, 420);
    } else if (el === 'lightning' || el === 'helicopter') {
      const g = sc.add.graphics().setDepth(depth + 2).setBlendMode(ADD);
      this.live.add(g);
      const arcs = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * Math.PI * 2 + R(-0.3, 0.3), L: R(50, 100) * k }));
      const draw = (alpha: number) => {
        g.clear();
        for (const c of arcs) {
          const ex = x + Math.cos(c.a) * c.L;
          const ey = y + Math.sin(c.a) * c.L * 0.6;
          for (const [w, col, al] of [
            [6, 0x3a7bff, 0.35],
            [3, 0x9fe2ff, 0.85],
            [1.5, 0xffffff, 1],
          ] as const) {
            g.lineStyle(w * k, col, al * alpha).beginPath().moveTo(x, y);
            for (let j = 1; j <= 4; j++) {
              const o = j < 4 ? R(-8, 8) * k : 0;
              g.lineTo(x + ((ex - x) * j) / 4 - Math.sin(c.a) * o, y + ((ey - y) * j) / 4 + Math.cos(c.a) * o);
            }
            g.strokePath();
          }
        }
      };
      draw(1);
      sc.time.delayedCall(60, () => g.active && draw(0.9));
      sc.time.delayedCall(130, () => g.active && draw(0.7));
      sc.time.delayedCall(210, () => g.active && draw(0.4));
      sc.time.delayedCall(280, () => this.kill(g));
      const flash = sc.add.circle(x, y, 30 * k, 0xfff36b, 0.7).setDepth(depth + 1).setBlendMode(ADD);
      this.fade(flash, { scale: 2.6, alpha: 0 }, 160);
    } else if (el === 'wind') {
      const swirl = sc.add.container(x, y).setDepth(depth + 2).setScale(0.4, 0.3);
      for (let i = 0; i < 4; i++) {
        const g = sc.add.graphics().setBlendMode(ADD);
        const a0 = (i / 4) * Math.PI * 2;
        g.lineStyle(R(3, 5) * k, i % 2 ? 0x9cf0b0 : 0xe0ffe8, 0.9).beginPath().arc(0, 0, R(26, 46) * k, a0, a0 + 1.8).strokePath();
        swirl.add(g);
      }
      this.fade(swirl, { angle: -420, scaleX: 1.6, scaleY: 1.1, alpha: 0 }, 460);
      for (let i = 0; i < 10; i++) {
        const a = R(0, Math.PI * 2);
        const d = R(50, 110) * k;
        const leaf = sc.add.ellipse(x, y, 11 * k, 5 * k, [0x5fd16f, 0x3fa85a, 0xb8ff9a][i % 3], 1).setRotation(a).setDepth(depth + 2);
        this.fade(leaf, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 26 * k, rotation: a + R(4, 8), alpha: 0 }, R(420, 620));
      }
      for (const dir of [-1, 1]) {
        const g = sc.add.graphics({ x, y }).setDepth(depth + 1).setBlendMode(ADD);
        g.lineStyle(3 * k, 0xe0ffe8, 0.8).beginPath().moveTo(0, 0).lineTo(dir * 30 * k, -5 * k).lineTo(dir * 60 * k, 0).strokePath();
        this.fade(g, { x: x + dir * 90 * k, alpha: 0, scaleX: 1.5 }, 380);
      }
    } else if (el === 'tulip') {
      for (let i = 0; i < 12; i++) {
        const p = sc.add.ellipse(x + R(-20, 20) * k, y + R(-10, 10) * k, 10 * k, 6 * k, [0xff6fae, 0xffb3d6, 0xe0457f][i % 3], 1).setRotation(R(0, 3)).setDepth(depth + 2);
        this.fade(p, { x: p.x + R(-60, 60) * k, y: p.y + R(40, 90) * k, rotation: p.rotation + R(2, 5), alpha: 0 }, R(600, 900));
      }
    } else if (el === 'shadow') {
      // (17-11-2026) sombra (ULTI o ESPECIAL): jirones negros con borde morado que suben como humo
      for (let i = 0; i < 8; i++) {
        const w = sc.add.ellipse(x + R(-22, 22) * k, y + R(-6, 6) * k, R(12, 20) * k, R(8, 13) * k, 0x14002e, 0.85).setStrokeStyle(2 * k, [0x9b4dff, 0xb27dff][i % 2], 0.9).setDepth(depth + 2);
        this.fade(w, { y: w.y - R(40, 80) * k, x: w.x + R(-16, 16) * k, scale: R(1.3, 1.8), alpha: 0 }, R(520, 820), R(0, 120));
      }
    } else if (el === 'ultra') {
      // (17-11-2026) ULTRA EFECTO: aros de aire blancos y menta + líneas de aire que salen girando
      for (let i = 0; i < 2; i++) {
        const ring = sc.add.circle(x, y, 18 * k, 0xffffff, 0).setStrokeStyle((4 - i) * k, i ? 0x9cf5d8 : 0xffffff, 0.95).setDepth(depth + 1).setBlendMode(ADD);
        this.fade(ring, { scale: 3.4 + i, alpha: 0 }, 360 + i * 80);
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const l = sc.add.rectangle(x + Math.cos(a) * 14 * k, y + Math.sin(a) * 8 * k, 16 * k, 2.4 * k, i % 3 ? 0xffffff : 0xc8ffd8, 0.95).setRotation(a).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(l, { x: x + Math.cos(a) * 70 * k, y: y + Math.sin(a) * 40 * k, rotation: a + 0.6, alpha: 0 }, R(300, 440));
      }
    } else if (el === 'acid') {
      // Gotas pegajosas de ácido saltan de la pared y se apagan al caer.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI + Math.PI, d = R(35, 90) * k;
        const drop = sc.add.ellipse(x, y, R(5, 9) * k, R(8, 14) * k, i % 4 === 0 ? 0x8a3dff : POWER_WALL[el].ring, 1).setRotation(a).setDepth(depth + 2);
        this.fade(drop, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + 35 * k, alpha: 0, scale: 0.25 }, R(360, 560));
      }
    } else if (el === 'barrage') {
      // (17-11-2026) RÁFAGA: unas pocas pelotas rebotan en la pared hacia la cancha (abajo y a los lados) y caen
      const g = ballSpray(sc, x, y, k, depth + 2, 5, { dist: [50, 110], ms: 560, fall: 50, angle: [0.25, Math.PI - 0.25], flat: 0.7, size: 6, ring: true }, (o) => this.kill(o));
      this.live.add(g);
    } else if (el === 'energy') {
      // (17-11-2026) BOLA DE ENERGÍA: aros blancos y celestes y chispas eléctricas que saltan de la pared
      for (let i = 0; i < 2; i++) {
        const ring = sc.add.circle(x, y, 18 * k, 0xffffff, 0).setStrokeStyle((4 - i) * k, i ? 0x5fe8ff : 0xffffff, 0.95).setDepth(depth + 1).setBlendMode(ADD);
        this.fade(ring, { scale: 3.6 + i, alpha: 0 }, 360 + i * 80);
      }
      for (let i = 0; i < 8; i++) {
        const st = sc.add.star(x + R(-22, 22) * k, y + R(-6, 6) * k, 4, 1.4 * k, 5 * k, [0xffffff, 0xc8f8ff, 0x5fe8ff][i % 3], 1).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(st, { y: st.y - R(30, 70) * k, x: st.x + R(-20, 20) * k, angle: R(-120, 120), alpha: 0 }, R(380, 620), R(0, 100));
      }
    } else if (el === 'comet') {
      // (17-11-2026) COMETA: llamarada azul que se abre en la pared y estrellas blancas y azules que saltan y caen
      for (let i = 0; i < 2; i++) {
        const ring = sc.add.circle(x, y, 16 * k, 0xffffff, 0).setStrokeStyle((4 - i) * k, i ? 0x2f6bff : 0x9cc4ff, 0.95).setDepth(depth + 1).setBlendMode(ADD);
        this.fade(ring, { scale: 3.4 + i, alpha: 0 }, 360 + i * 80);
      }
      for (let i = 0; i < 9; i++) {
        const st = sc.add.star(x + R(-20, 20) * k, y + R(-6, 6) * k, 5, 1.6 * k, 5 * k, [0xffffff, 0xcfe2ff, 0x6fa4ff][i % 3], 1).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(st, { y: st.y + R(20, 70) * k, x: st.x + R(-50, 50) * k, angle: R(-180, 180), alpha: 0 }, R(480, 720), R(0, 100));
      }
    } else if (el === 'light') {
      // (17-11-2026) luz (ULTI o ESPECIAL): anillo dorado y estrellitas blancas y doradas que suben
      const ring = sc.add.circle(x, y, 18 * k, 0xffffff, 0).setStrokeStyle(3 * k, 0xffd86b, 0.9).setDepth(depth + 1).setBlendMode(ADD);
      this.fade(ring, { scale: 3, alpha: 0 }, 380);
      for (let i = 0; i < 8; i++) {
        const st = sc.add.star(x + R(-24, 24) * k, y + R(-6, 6) * k, 4, 1.5 * k, 4.5 * k, [0xffffff, 0xffe48a, 0xfff1b8][i % 3], 1).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(st, { y: st.y - R(40, 80) * k, x: st.x + R(-14, 14) * k, angle: R(-90, 90), alpha: 0 }, R(500, 760), R(0, 120));
      }
    } else {
      // fuego: brasas que suben despacio
      for (let i = 0; i < 8; i++) {
        const e = sc.add.star(x + R(-24, 24) * k, y, 4, 1.2 * k, 3.5 * k, [0xffd23a, 0xff7a1a, 0xfff2a0][i % 3], 1).setDepth(depth + 2).setBlendMode(ADD);
        this.fade(e, { y: e.y - R(40, 90) * k, x: e.x + R(-14, 14) * k, alpha: 0 }, R(500, 800), R(40, 160));
      }
    }
  }

  clear() {
    for (const o of [...this.live]) {
      this.scene.tweens.killTweensOf(o);
      this.kill(o);
    }
  }

  private fade(o: Phaser.GameObjects.GameObject, props: object, duration: number, delay = 0) {
    this.live.add(o);
    this.scene.tweens.add({ targets: o, ...props, duration, delay, ease: 'Quad.easeOut', onComplete: () => this.kill(o) });
  }

  private kill(o: Phaser.GameObjects.GameObject) {
    if (!this.live.delete(o)) return;
    o.destroy();
  }
}

/** Sonido propio del poder al chocar: chasquido eléctrico (rayo), tintineo (hielo) o ráfaga (viento). */
function elementSound(scene: Phaser.Scene, el: FxElement) {
  const ctx = (scene.sound as Phaser.Sound.WebAudioSoundManager)?.context as AudioContext | undefined;
  if (!ctx || ctx.state !== 'running' || (el !== 'lightning' && el !== 'ice' && el !== 'wind')) return;
  const now = ctx.currentTime;
  if (el === 'ice') {
    // tintineo de cristal: dos notas agudas cortas
    [2093, 2794].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = now + i * 0.05;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.27);
    });
    return;
  }
  // rayo: ruido agudo y seco · viento: ruido que barre de grave a agudo
  const dur = el === 'lightning' ? 0.14 : 0.45;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = el === 'lightning' ? 'highpass' : 'bandpass';
  f.frequency.setValueAtTime(el === 'lightning' ? 3000 : 500, now);
  f.frequency.exponentialRampToValueAtTime(el === 'lightning' ? 1800 : 1600, now + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(el === 'lightning' ? 0.25 : 0.2, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(now);
  src.stop(now + dur);
}

/** Golpe seco (muro) o vibración metálica (valla), sintetizados (el juego no tiene archivos de sonido). */
function wallSound(scene: Phaser.Scene, kind: 'pad' | 'fence', power: boolean) {
  const ctx = (scene.sound as Phaser.Sound.WebAudioSoundManager)?.context as AudioContext | undefined;
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = kind === 'pad' ? 0.32 : 0.18;
  out.connect(ctx.destination);
  const len = Math.floor(ctx.sampleRate * (kind === 'pad' ? 0.09 : 0.16));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, kind === 'pad' ? 4 : 2);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = kind === 'pad' ? 'lowpass' : 'bandpass';
  f.frequency.value = kind === 'pad' ? 700 : 3200;
  noise.connect(f).connect(out);
  noise.start(now);
  if (kind === 'pad') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(power ? 120 : 150, now);
    o.frequency.exponentialRampToValueAtTime(60, now + 0.14);
    g.gain.setValueAtTime(0.9, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    o.connect(g).connect(out);
    o.start(now);
    o.stop(now + 0.17);
  }
}
