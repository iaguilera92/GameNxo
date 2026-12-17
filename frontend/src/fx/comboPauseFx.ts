import Phaser from 'phaser';
import { spritesIn } from './SmashCinematic';
import type { PassiveId } from '../domain/characterPassives';
/** mezcla dos colores (`k` = cuánto de `b`) */
const mixColor = (a: number, b: number, k: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s;
  return ch(16) | ch(8) | ch(0);
};

/**
 * (cambio 903, usuario) EFECTOS DE LA PAUSA DEL COMBO (los ~3 s de pantalla oscura antes del golpe; 10 s en el nivel 9). Solo dibujo: no
 * cambia la lógica del COMBO, el reconocimiento de figuras ni los tiempos. Se crea al empezar la pausa (MatchScene.startComboPause), se
 * actualiza en cada cuadro (tickComboPause) y se destruye al terminar (clearComboPause). Vale para quien usa el COMBO: tú, el rival bot y el
 * rival online. Todo va por encima del oscurecido de la pausa (5580) y del del tutorial (5600).
 *   EFECTO       3 espirales finas alrededor de la pelota (cambio 927: sin aros) y el personaje brilla del color de la pasiva
 *   AGILIDAD     rastro corto de velocidad: imágenes residuales muy sutiles (se apagan en ~0,2 s, nunca un clon sólido) y rayitas verde-azuladas
 *   RESISTENCIA  escudo circular AZUL alrededor del personaje que se agranda despacio; un pulso al empezar y otro al completar la figura
 *   FUERZA       (cambio 921) AURA ROJA detrás del personaje que crece y se enciende en la pausa, con lenguas que suben, y CHISPAS en la
 *                raqueta (junto a la pelota), cada vez más; las líneas de velocidad, chispas y humo de los pies siguen en MatchScene.strengthChargeFx
 *   PRECISIÓN    (cambio 924) LÁSERES finos desde la raqueta (la pelota) a cada X de la figura y ESQUINAS DE VISOR en los bordes de la vista
 *                (solo tu COMBO: necesita `targets`); la mira la mueve MatchScene
 * (cambio 924, usuario) extras: AGILIDAD chispas ELÉCTRICAS alrededor del cuerpo; FUERZA SUELO que se AGRIETA bajo los pies (grietas que
 * brillan); EFECTO la pelota GIRA (costura que rota) y deja una ESTELA DE VIENTO en curva; RESISTENCIA HEXÁGONOS en el escudo que brillan
 * donde pasa el dedo (`finger`)
 */
export interface ComboPauseView {
  /** pies del personaje (pantalla del mundo) y alto aproximado del cuerpo */
  footX: number;
  footY: number;
  bodyH: number;
  /** profundidad del dibujo del personaje */
  actorDepth: number;
  /** pelota en el aire, su profundidad y su escala de perspectiva */
  ballX: number;
  ballY: number;
  ballDepth: number;
  ballK: number;
  /** (cambio 924) PRECISIÓN: dónde están las X de la figura (mundo); sin esto no hay láseres ni visor */
  targets?: { x: number; y: number }[];
  /** (cambio 924) RESISTENCIA: dónde está el dedo deslizando (mundo), para encender los hexágonos */
  finger?: { x: number; y: number } | null;
}

const SHIELD_BLUE = 0x3d9bff;
const SHIELD_LIGHT = 0xbfe2ff;
const SPEED_COLS = [0x5ff0c8, 0x6ad7ff, 0x9dffe6];
const AURA_COLS = [0xff2a1f, 0xff5a2a, 0xff8a3d];
const SPARK_COLS = [0xffffff, 0xffe066, 0xffa23a, 0xff4d3a];
const ELECTRIC_COLS = [0xffffff, 0x9be8ff, 0x5fd0ff];
const CRACK_COLS = [0xff6a2a, 0xffb347];

export class ComboPauseFx {
  private g: Phaser.GameObjects.Graphics;
  /** (AGILIDAD) imágenes residuales vivas */
  private ghosts: { img: Phaser.GameObjects.Image; age: number }[] = [];
  private ghostEvery = 0;
  /** (AGILIDAD) rayitas de velocidad */
  private dashes: { x: number; y: number; dx: number; dy: number; len: number; age: number; life: number; col: number }[] = [];
  private lastFoot: { x: number; y: number } | null = null;
  /** (FUERZA) segundo dibujo, sobre la pelota (las chispas de la raqueta); el aura va en `g`, detrás del personaje */
  private g2: Phaser.GameObjects.Graphics | null = null;
  /** (cambio 927, EFECTO) brillo del personaje, detrás de él */
  private g3: Phaser.GameObjects.Graphics | null = null;
  /** (FUERZA) lenguas del aura y chispas de la raqueta */
  private flames: { x: number; y: number; vy: number; r: number; age: number; life: number; col: number }[] = [];
  private sparks: { x: number; y: number; vx: number; vy: number; age: number; life: number; col: number }[] = [];
  /** (cambio 924, AGILIDAD) arcos eléctricos vivos */
  private bolts: { pts: { x: number; y: number }[]; age: number; life: number; col: number }[] = [];
  private boltEvery = 0;
  /** (cambio 924, FUERZA) grietas del suelo: ramas en unidades de `bodyH`, desde los pies (se generan una vez) */
  private cracks: { x: number; y: number }[][] = [];
  /** (cambio 924, RESISTENCIA) brillo de cada hexágono del escudo (índice -> 0..1) */
  private hexGlow = new Map<number, number>();
  /** (RESISTENCIA) pulsos en curso: segundos desde que salieron */
  private pulses: number[] = [];
  private t = 0;
  private dead = false;
  /** (cambio 904) RESISTENCIA: dónde y de qué tamaño está el escudo (mundo), para que el aro de la figura vaya sobre él */
  shield: { cx: number; cy: number; r: number } | null = null;

  constructor(private scene: Phaser.Scene, private kind: PassiveId, private ch: Phaser.GameObjects.Container, private color: number) {
    // (14-12-2026) 'starOf' = su personaje: el COMBO dividido oculta del panel de arriba lo que va pegado a él (aura, escudo, chispas, estelas)
    this.g = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setData('starOf', ch);
    if (kind === 'resistance') this.pulse();
    if (kind === 'strength' || kind === 'agility' || kind === 'spin' || kind === 'precision') this.g2 = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    if (kind === 'strength') this.cracks = makeCracks();
    if (kind === 'spin' || kind === 'precision') this.g3 = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setData('starOf', ch);
  }

  /** (RESISTENCIA) onda de pulso: al activarse y al completar la figura */
  pulse() {
    if (this.kind === 'resistance') this.pulses.push(0);
  }

  /** `p` = cuánto va de la pausa (0..1) */
  update(dt: number, p: number, v: ComboPauseView) {
    if (this.dead) return;
    this.t += dt;
    const g = this.g.clear();
    if (this.kind === 'spin') this.drawSpin(g, p, v);
    else if (this.kind === 'agility') this.drawAgility(g, dt, v);
    else if (this.kind === 'resistance') this.drawShield(g, dt, p, v);
    else if (this.kind === 'strength') this.drawStrength(g, dt, p, v);
    else if (this.kind === 'precision') this.drawPrecision(p, v);
    if (this.kind === 'agility') this.drawElectric(dt, p, v);
    if (this.kind === 'spin') this.drawSpinBall(p, v);
  }

  /** (cambio 924) AGILIDAD: arcos eléctricos en zigzag que saltan alrededor del cuerpo (delante de él), cada vez más seguidos */
  private drawElectric(dt: number, p: number, v: ComboPauseView) {
    const g2 = this.g2;
    if (!g2) return;
    g2.clear().setDepth(v.actorDepth + 1);
    const I = 0.4 + 0.6 * Math.min(1, p);
    const cx = v.footX;
    const cy = v.footY - v.bodyH * 0.5;
    const rx = v.bodyH * 0.34;
    const ry = v.bodyH * 0.55;
    this.boltEvery -= dt;
    if (this.boltEvery <= 0) {
      this.boltEvery = 0.09 - 0.05 * I;
      const a0 = Math.random() * Math.PI * 2;
      const a1 = a0 + (0.6 + Math.random() * 0.9) * (Math.random() < 0.5 ? -1 : 1);
      const n = 6;
      const pts = Array.from({ length: n + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / n;
        const j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * v.bodyH * 0.16;
        return { x: cx + Math.cos(a) * (rx + j), y: cy + Math.sin(a) * (ry + j) };
      });
      this.bolts.push({ pts, age: 0, life: 0.09 + Math.random() * 0.06, col: ELECTRIC_COLS[Math.floor(Math.random() * ELECTRIC_COLS.length)] });
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      const u = b.age / b.life;
      if (u >= 1) {
        this.bolts.splice(i, 1);
        continue;
      }
      g2.lineStyle(6, 0x5fd0ff, 0.3 * (1 - u)).strokePoints(b.pts, false);
      g2.lineStyle(2.2, b.col, 1 - u).strokePoints(b.pts, false);
      const e = b.pts[b.pts.length - 1];
      g2.fillStyle(0xffffff, 0.8 * (1 - u)).fillCircle(e.x, e.y, 2.5);
    }
  }

  /** (cambio 924) PRECISIÓN: láseres finos de la raqueta a cada X (con un punto que corre por ellos) y esquinas de visor en la vista */
  private drawPrecision(p: number, v: ComboPauseView) {
    // (17-12-2026, usuario) AURA en los PIES del personaje (jugador o rival): aros del color de la pasiva en el suelo, que laten y se abren
    const ga = this.g3;
    if (ga) {
      ga.clear().setDepth(v.actorDepth - 0.5);
      const Ia = 0.4 + 0.6 * Math.min(1, p);
      const w = v.bodyH * 1.5, h = w * 0.32; // (17-12-2026, usuario) más amplia (antes 0,95)
      const beat = 0.9 + 0.1 * Math.sin(this.t * 7);
      ga.fillStyle(this.color, 0.16 * Ia * beat).fillEllipse(v.footX, v.footY, w * beat, h * beat);
      ga.fillStyle(0xffffff, 0.12 * Ia).fillEllipse(v.footX, v.footY, w * 0.45, h * 0.45);
      for (let i = 0; i < 2; i++) {
        const u = (this.t * 0.9 + i * 0.5) % 1;
        ga.lineStyle(3 * (1 - u) + 1, this.color, 0.75 * Ia * (1 - u)).strokeEllipse(v.footX, v.footY, w * (0.5 + 0.7 * u), h * (0.5 + 0.7 * u));
      }
    }
    const g2 = this.g2;
    if (!g2) return;
    g2.clear();
    if (!v.targets?.length) return;
    g2.setDepth(v.ballDepth + 1);
    const cam = this.scene.cameras.main;
    const z = cam.zoom || 1;
    const I = 0.5 + 0.5 * Math.min(1, p);
    for (const [i, t] of v.targets.entries()) {
      g2.lineStyle(5 / z, this.color, 0.22 * I).lineBetween(v.ballX, v.ballY, t.x, t.y);
      g2.lineStyle(1.6 / z, 0xffffff, 0.75 * I).lineBetween(v.ballX, v.ballY, t.x, t.y);
      const u = (this.t * 1.6 + i * 0.5) % 1;
      g2.fillStyle(0xffffff, 0.9 * I).fillCircle(v.ballX + (t.x - v.ballX) * u, v.ballY + (t.y - v.ballY) * u, 3 / z);
      g2.lineStyle(2 / z, this.color, 0.8 * I).strokeCircle(t.x, t.y, (10 + 3 * Math.sin(this.t * 8 + i)) / z);
    }
    // esquinas de visor: en los bordes de lo que se ve (con el zoom de la pausa), con un leve latido
    const wv = cam.worldView;
    const m = (18 + 3 * Math.sin(this.t * 5)) / z;
    const L = 46 / z;
    const x0 = wv.x + m, y0 = wv.y + m, x1 = wv.right - m, y1 = wv.bottom - m;
    g2.lineStyle(4 / z, this.color, 0.85 * I);
    g2.lineBetween(x0, y0, x0 + L, y0).lineBetween(x0, y0, x0, y0 + L);
    g2.lineBetween(x1, y0, x1 - L, y0).lineBetween(x1, y0, x1, y0 + L);
    g2.lineBetween(x0, y1, x0 + L, y1).lineBetween(x0, y1, x0, y1 - L);
    g2.lineBetween(x1, y1, x1 - L, y1).lineBetween(x1, y1, x1, y1 - L);
  }

  /** (cambio 924) EFECTO: costura de la pelota que GIRA y estela de viento: arcos blancos que pasan barriendo en curva alrededor de ella */
  private drawSpinBall(p: number, v: ComboPauseView) {
    const g2 = this.g2;
    if (!g2) return;
    g2.clear().setDepth(v.ballDepth + 2);
    const k = Math.max(0.6, v.ballK);
    const I = 0.35 + 0.65 * Math.min(1, p);
    const rb = 9 * k;
    const rot = this.t * (8 + 14 * I);
    // costura en "S" que rota sobre la pelota
    const seam = Array.from({ length: 17 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 16) * Math.PI;
      const x = Math.sin(a) * rb * 0.85;
      const y = Math.sin(2 * a) * rb * 0.35;
      return { x: v.ballX + x * Math.cos(rot) - y * Math.sin(rot), y: v.ballY + x * Math.sin(rot) + y * Math.cos(rot) };
    });
    g2.lineStyle(2.2 * k, 0xffffff, 0.9).strokePoints(seam, false);
    // estela de viento: 3 arcos largos que se afinan, girando alrededor de la pelota
    for (let i = 0; i < 3; i++) {
      const R = (26 + 9 * i) * k * (1 + 0.3 * I);
      const a0 = rot * 0.35 + (i * Math.PI * 2) / 3;
      const span = 1.1 + 0.6 * I;
      const N = 10;
      for (let j = 1; j <= N; j++) {
        const f0 = (j - 1) / N;
        const f1 = j / N;
        const ax = a0 - span * f0;
        const bx = a0 - span * f1;
        // (cambio 927) estela BLANCA (con un toque del color de la pasiva en la cola), que destaque sobre las espirales
        g2.lineStyle((3.4 * (1 - f0) + 0.6) * k, j < 6 ? 0xffffff : mixColor(0xffffff, this.color, 0.4), 0.9 * I * (1 - f0))
          .lineBetween(v.ballX + Math.cos(ax) * R, v.ballY + Math.sin(ax) * R * 0.7, v.ballX + Math.cos(bx) * R, v.ballY + Math.sin(bx) * R * 0.7);
      }
    }
  }

  /** FUERZA: aura roja que crece (1 -> 1,35) y se enciende (30 % -> 100 %) a lo largo de la pausa, lenguas que suben, y chispas en la raqueta */
  private drawStrength(g: Phaser.GameObjects.Graphics, dt: number, p: number, v: ComboPauseView) {
    const I = 0.3 + 0.7 * Math.min(1, p);
    const grow = 1 + 0.35 * Math.min(1, p);
    const cx = v.footX;
    const cy = v.footY - v.bodyH * 0.5;
    const rx = v.bodyH * 0.4 * grow;
    const ry = v.bodyH * 0.62 * grow;
    const beat = 0.85 + 0.15 * Math.sin(this.t * (8 + 10 * I));
    g.setDepth(v.actorDepth - 0.5);
    // (cambio 924) SUELO que se AGRIETA bajo los pies: las grietas crecen con la pausa y brillan (naranja / amarillo), en perspectiva de suelo
    const reach = Math.min(1, 0.15 + p * 1.1);
    for (const [ci, br] of this.cracks.entries()) {
      const n = Math.max(1, Math.ceil((br.length - 1) * reach));
      const pts = br.slice(0, n + 1).map((q) => ({ x: v.footX + q.x * v.bodyH, y: v.footY + q.y * v.bodyH }));
      g.lineStyle(6, CRACK_COLS[0], 0.25 * I).strokePoints(pts, false);
      g.lineStyle(2.4, CRACK_COLS[ci % 2], 0.9 * I * (0.8 + 0.2 * Math.sin(this.t * 14 + ci))).strokePoints(pts, false);
    }
    g.fillStyle(CRACK_COLS[0], 0.35 * I).fillEllipse(v.footX, v.footY, v.bodyH * 0.8 * reach, v.bodyH * 0.22 * reach); // (17-12-2026) más amplio (antes 0,5 × 0,14)
    // (usuario: "quítale ese círculo rojo alrededor del personaje") sin el aura de elipses ni su borde; quedan las lenguas, grietas y chispas
    void beat;
    // lenguas que suben desde el contorno del aura
    if (Math.random() < 0.5 + 0.5 * I) {
      const a = Math.PI * (0.15 + 0.7 * Math.random());
      this.flames.push({
        x: cx + Math.cos(a) * rx * (Math.random() < 0.5 ? -1 : 1),
        y: cy + Math.sin(a) * ry * 0.6,
        vy: -(v.bodyH * (0.9 + 0.8 * I)),
        r: v.bodyH * (0.05 + 0.04 * Math.random()) * grow,
        age: 0,
        life: 0.35 + 0.2 * Math.random(),
        col: AURA_COLS[Math.floor(Math.random() * AURA_COLS.length)],
      });
    }
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i];
      f.age += dt;
      const u = f.age / f.life;
      if (u >= 1) {
        this.flames.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
      g.fillStyle(f.col, 0.55 * I * (1 - u)).fillCircle(f.x, f.y, f.r * (1 - 0.6 * u));
    }
    // chispas en la raqueta (junto a la pelota): saltan en todas direcciones, más con la pausa
    const g2 = this.g2;
    if (!g2) return;
    g2.clear().setDepth(v.ballDepth + 1);
    const k = Math.max(0.6, v.ballK);
    const n = Math.random() < 0.4 + 0.6 * I ? 1 + Math.round(2 * I) : 0;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (90 + 160 * Math.random()) * k;
      this.sparks.push({ x: v.ballX, y: v.ballY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 * k, age: 0, life: 0.18 + 0.14 * Math.random(), col: SPARK_COLS[Math.floor(Math.random() * SPARK_COLS.length)] });
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      const u = s.age / s.life;
      if (u >= 1) {
        this.sparks.splice(i, 1);
        continue;
      }
      const x0 = s.x + s.vx * s.age;
      const y0 = s.y + s.vy * s.age + 220 * k * s.age * s.age;
      g2.lineStyle(2.2 * k, s.col, 1 - u).lineBetween(x0, y0, x0 - s.vx * 0.035, y0 - s.vy * 0.035);
    }
    // brillo de la raqueta cargándose
    g2.fillStyle(0xff8a3d, 0.25 * I * beat).fillCircle(v.ballX, v.ballY, (14 + 10 * I) * k);
  }

  /**
   * EFECTO: (cambio 927, usuario) sin los aros: solo 3 espirales FINAS y tenues alrededor de la pelota (lo que destaca es la costura que gira y la
   * estela blanca, drawSpinBall) y el PERSONAJE BRILLA un poco del color de la pasiva (halo suave detrás de él, con latido)
   */
  private drawSpin(g: Phaser.GameObjects.Graphics, p: number, v: ComboPauseView) {
    const I = 0.25 + 0.75 * Math.min(1, p);
    // brillo del personaje (detrás)
    const gb = this.g3;
    if (gb) {
      gb.clear().setDepth(v.actorDepth - 0.5);
      const cx = v.footX;
      const cy = v.footY - v.bodyH * 0.5;
      const beat = 0.85 + 0.15 * Math.sin(this.t * 6);
      for (let i = 0; i < 3; i++) {
        const k = 1 - i * 0.2;
        gb.fillStyle(i === 2 ? mixColor(this.color, 0xffffff, 0.3) : this.color, (0.08 + 0.05 * i) * (0.5 + 0.5 * I) * beat).fillEllipse(cx, cy, v.bodyH * 0.78 * k, v.bodyH * 1.18 * k);
      }
    }
    // (usuario: "no está en el centro del personaje y le falta brillar del color de la pasiva") las rayas giran en el CENTRO DEL CUERPO,
    // del color de la pasiva (centro claro del mismo color, no blanco), con un halo que late
    // (15-12-2026, usuario) las rayas de antes del golpe, MÁS GRANDES, más numerosas y más BLANCAS con un toque VERDE al girar, y con más efecto: una segunda
    // tanda que gira al revés, chispas que orbitan y un aro blanco que se abre cada tanto. Siguen girando en el CENTRO DEL CUERPO
    const GREEN = 0x62ffb0;
    const pulse = 1 + 0.12 * Math.sin(this.t * 9);
    const k = Math.max(0.9, v.bodyH / 70) * 1.9 * pulse; // antes ×1,3
    const x = v.footX;
    const y = v.footY - v.bodyH * 0.5;
    const mid = mixColor(0xffffff, GREEN, 0.4);
    // (17-12-2026, usuario: "no se ve el personaje; el brillo no debe opacar su presencia") el remolino va DETRÁS del personaje y sin el disco blanco
    g.setDepth(v.actorDepth - 0.4);
    g.fillStyle(GREEN, 0.1 * I * pulse).fillCircle(x, y, 46 * k);
    const spin = this.t * (5 + 9 * I);
    const ray = (a0: number, r0: number, r1: number, turn: number, w: number, a: number) => {
      const pts: { x: number; y: number }[] = [];
      for (let j = 0; j <= 9; j++) {
        const u = j / 9;
        const r = r0 + (r1 - r0) * u;
        const ang = a0 + u * turn;
        pts.push({ x: x + Math.cos(ang) * r, y: y + Math.sin(ang) * r });
      }
      g.lineStyle(w * 2.2, GREEN, 0.2 * a * I).strokePoints(pts, false); // halo verde
      g.lineStyle(w * 1.2, mid, 0.6 * a * I).strokePoints(pts, false); // cuerpo blanco-verdoso
      g.lineStyle(w * 0.5, 0xffffff, 0.95 * a * I).strokePoints(pts, false); // núcleo blanco
    };
    const n = 5 + Math.round(3 * I); // (17-12-2026, usuario: "quítale un poco de rayas") de 5 a 8 (antes 8 a 14)
    for (let b = 0; b < n; b++) ray(spin + (b * Math.PI * 2) / n, 14 * k, (26 + 26 * I) * k, 1.35, (3.6 + 3 * I) * k, 1);
    // segunda tanda: más larga y fina. (17-12-2026, usuario: "2 rayas en distintas direcciones, debe ser una sola") gira y se curva en el MISMO
    // sentido que la primera (antes al revés)
    const m = 3 + Math.round(2 * I); // (antes 6 a 10)
    for (let b = 0; b < m; b++) ray(spin * 0.7 + (b * Math.PI * 2) / m, 20 * k, (40 + 30 * I) * k, 1.0, (2 + 1.6 * I) * k, 0.8);
    // chispas que orbitan siguiendo las rayas
    for (let s = 0; s < 8; s++) {
      const ang = spin * 1.3 + (s * Math.PI * 2) / 8;
      const r = (30 + 22 * I) * k * (0.85 + 0.15 * Math.sin(this.t * 5 + s));
      g.fillStyle(s % 2 ? 0xffffff : GREEN, 0.9 * I).fillCircle(x + Math.cos(ang) * r, y + Math.sin(ang) * r, (2.2 + 1.6 * (s % 3 === 0 ? 1 : 0)) * k);
    }
    // aro blanco que se abre y se apaga (cada ~0,7 s)
    const ringT = (this.t % 0.7) / 0.7;
    g.lineStyle(3 * k * (1 - ringT) + 0.6, 0xffffff, 0.55 * I * (1 - ringT)).strokeCircle(x, y, (16 + 56 * ringT) * k);
  }
  /** AGILIDAD: imágenes residuales MUY tenues (se borran solas) y rayitas de desplazamiento detrás del movimiento */
  private drawAgility(g: Phaser.GameObjects.Graphics, dt: number, v: ComboPauseView) {
    g.setDepth(v.actorDepth - 0.8);
    const moved = this.lastFoot ? Math.hypot(v.footX - this.lastFoot.x, v.footY - this.lastFoot.y) : 0;
    const dir = this.lastFoot && moved > 0.01 ? { x: (v.footX - this.lastFoot.x) / moved, y: (v.footY - this.lastFoot.y) / moved } : { x: 0, y: -1 };
    this.lastFoot = { x: v.footX, y: v.footY };
    // imagen residual cada 60 ms mientras se mueve (o una cada tanto, quieto): copia del cuadro actual, del color de velocidad, muy tenue
    this.ghostEvery -= dt;
    if (this.ghostEvery <= 0 && this.ghosts.length < 6) {
      this.ghostEvery = moved > 0.4 ? 0.06 : 0.16;
      for (const o of spritesIn(this.ch)) {
        if (!o.visible || !o.frame || o.alpha <= 0) continue;
        const m = o.getWorldTransformMatrix();
        const img = this.scene.add.image(m.tx, m.ty, o.texture.key, o.frame.name)
          .setData('starOf', this.ch)
          .setOrigin(o.originX, o.originY)
          .setScale(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d))
          .setFlipX(o.flipX !== m.a < 0)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTintFill(SPEED_COLS[1])
          .setAlpha(0.16)
          .setDepth(v.actorDepth - 0.6);
        this.ghosts.push({ img, age: 0 });
      }
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const gh = this.ghosts[i];
      gh.age += dt;
      const f = gh.age / 0.22;
      if (f >= 1 || !gh.img.active) {
        gh.img.destroy();
        this.ghosts.splice(i, 1);
        continue;
      }
      gh.img.setAlpha(0.16 * (1 - f));
    }
    // rayitas: salen del cuerpo hacia atrás del movimiento
    if (Math.random() < (moved > 0.4 ? 0.9 : 0.35)) {
      const side = (Math.random() - 0.5) * v.bodyH * 0.5;
      this.dashes.push({
        x: v.footX + side,
        y: v.footY - Math.random() * v.bodyH * 0.9,
        dx: -dir.x,
        dy: -dir.y,
        len: v.bodyH * (0.18 + Math.random() * 0.2),
        age: 0,
        life: 0.16 + Math.random() * 0.1,
        col: SPEED_COLS[Math.floor(Math.random() * SPEED_COLS.length)],
      });
    }
    for (let i = this.dashes.length - 1; i >= 0; i--) {
      const d = this.dashes[i];
      d.age += dt;
      const f = d.age / d.life;
      if (f >= 1) {
        this.dashes.splice(i, 1);
        continue;
      }
      const sx = d.x + d.dx * d.len * f * 1.6;
      const sy = d.y + d.dy * d.len * f * 1.6;
      g.lineStyle(2.4, d.col, 0.7 * (1 - f)).lineBetween(sx, sy, sx + d.dx * d.len, sy + d.dy * d.len);
    }
  }

  /** RESISTENCIA: escudo azul que se agranda despacio (de 1 a 1,3 veces) y sus pulsos */
  private drawShield(g: Phaser.GameObjects.Graphics, dt: number, p: number, v: ComboPauseView) {
    g.setDepth(v.actorDepth + 40);
    const cx = v.footX;
    const cy = v.footY - v.bodyH * 0.5;
    const r = Math.max(52, v.bodyH * 0.82) * (1 + 0.3 * Math.min(1, p));
    this.shield = { cx, cy, r };
    const breath = 0.85 + 0.15 * Math.sin(this.t * 6);
    g.fillStyle(SHIELD_BLUE, 0.1 * breath).fillCircle(cx, cy, r);
    g.lineStyle(12, SHIELD_BLUE, 0.28 * breath).strokeCircle(cx, cy, r + 3);
    g.lineStyle(5, SHIELD_BLUE, 0.95).strokeCircle(cx, cy, r);
    g.lineStyle(2, SHIELD_LIGHT, 0.9).strokeCircle(cx, cy, r - 5);
    // (cambio 924) HEXÁGONOS en el escudo: tenues siempre; los que toca el dedo se encienden y se apagan solos
    const hs = r / 4.2;
    let hi = 0;
    for (let qy = -5; qy <= 5; qy++) {
      for (let qx = -5; qx <= 5; qx++) {
        const hx = cx + hs * Math.sqrt(3) * (qx + (qy & 1 ? 0.5 : 0));
        const hy = cy + hs * 1.5 * qy;
        const idx = hi++;
        if (Math.hypot(hx - cx, hy - cy) > r - hs * 0.7) continue;
        let glow = Math.max(0, (this.hexGlow.get(idx) ?? 0) - dt * 2.2);
        if (v.finger && Math.hypot(v.finger.x - hx, v.finger.y - hy) < hs * 1.3) glow = 1;
        this.hexGlow.set(idx, glow);
        const pts = Array.from({ length: 6 }, (_, k) => {
          const a = Math.PI / 6 + (k * Math.PI) / 3;
          return { x: hx + Math.cos(a) * hs * 0.92, y: hy + Math.sin(a) * hs * 0.92 };
        });
        if (glow > 0) g.fillStyle(SHIELD_LIGHT, 0.45 * glow).fillPoints(pts, true);
        g.lineStyle(1.6 + 2 * glow, glow > 0 ? 0xffffff : SHIELD_LIGHT, 0.22 + 0.7 * glow).strokePoints(pts, true);
      }
    }
    // placas que giran por fuera
    for (let i = 0; i < 6; i++) {
      const a0 = this.t * 1.6 + (i / 6) * Math.PI * 2;
      g.lineStyle(4, SHIELD_LIGHT, 0.7).beginPath().arc(cx, cy, r + 10, a0, a0 + 0.62).strokePath();
    }
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i] += dt;
      const f = this.pulses[i] / 0.55;
      if (f >= 1) {
        this.pulses.splice(i, 1);
        continue;
      }
      g.lineStyle(8 * (1 - f) + 1, SHIELD_LIGHT, 0.9 * (1 - f)).strokeCircle(cx, cy, r * (1 + 0.6 * f));
    }
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    for (const gh of this.ghosts) gh.img.destroy();
    this.ghosts.length = 0;
    this.dashes.length = 0;
    this.flames.length = 0;
    this.bolts.length = 0;
    this.sparks.length = 0;
    this.g2?.destroy();
    this.g3?.destroy();
    this.g.destroy();
  }
}

/** (cambio 924) FUERZA: ramas de grietas desde los pies (unidades de alto del cuerpo; y aplastada, es el suelo) */
function makeCracks(): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  // (17-12-2026, usuario: "que se rompa un poco más, más amplia") 10 ramas (antes 7), más largas (≈ el doble de alcance) y con ramitas que salen de ellas
  const n = 10;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    let x = 0;
    let y = 0;
    const br = [{ x, y }];
    const segs = 6 + Math.floor(Math.random() * 2);
    for (let j = 0; j < segs; j++) {
      a += (Math.random() - 0.5) * 0.9;
      const len = 0.11 + Math.random() * 0.09;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len * 0.35;
      br.push({ x, y });
      // ramita lateral desde la mitad de la grieta
      if (j === 2 || (j === 4 && Math.random() < 0.5)) {
        let bx = x, by = y, ba = a + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.5);
        const twig = [{ x: bx, y: by }];
        for (let k = 0; k < 3; k++) {
          ba += (Math.random() - 0.5) * 0.7;
          const l = 0.06 + Math.random() * 0.06;
          bx += Math.cos(ba) * l;
          by += Math.sin(ba) * l * 0.35;
          twig.push({ x: bx, y: by });
        }
        out.push(twig);
      }
    }
    out.push(br);
  }
  return out;
}
