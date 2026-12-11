import Phaser from 'phaser';
import { spritesIn } from './SmashCinematic';
import type { PassiveId } from '../domain/characterPassives';

/**
 * (cambio 903, usuario) EFECTOS DE LA PAUSA DEL COMBO (los ~3 s de pantalla oscura antes del golpe; 10 s en el nivel 9). Solo dibujo: no
 * cambia la lógica del COMBO, el reconocimiento de figuras ni los tiempos. Se crea al empezar la pausa (MatchScene.startComboPause), se
 * actualiza en cada cuadro (tickComboPause) y se destruye al terminar (clearComboPause). Vale para quien usa el COMBO: tú, el rival bot y el
 * rival online. Todo va por encima del oscurecido de la pausa (5580) y del del tutorial (5600).
 *   EFECTO       líneas curvas que giran alrededor de la pelota (como las del DROP SHOT 0), del color de la pasiva; empiezan suaves y crecen
 *   AGILIDAD     rastro corto de velocidad: imágenes residuales muy sutiles (se apagan en ~0,2 s, nunca un clon sólido) y rayitas verde-azuladas
 *   RESISTENCIA  escudo circular AZUL alrededor del personaje que se agranda despacio; un pulso al empezar y otro al completar la figura
 *   FUERZA y PRECISIÓN no dibujan aquí (FUERZA ya tiene su efecto; la mira de PRECISIÓN la mueve MatchScene)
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
}

const SHIELD_BLUE = 0x3d9bff;
const SHIELD_LIGHT = 0xbfe2ff;
const SPEED_COLS = [0x5ff0c8, 0x6ad7ff, 0x9dffe6];

export class ComboPauseFx {
  private g: Phaser.GameObjects.Graphics;
  /** (AGILIDAD) imágenes residuales vivas */
  private ghosts: { img: Phaser.GameObjects.Image; age: number }[] = [];
  private ghostEvery = 0;
  /** (AGILIDAD) rayitas de velocidad */
  private dashes: { x: number; y: number; dx: number; dy: number; len: number; age: number; life: number; col: number }[] = [];
  private lastFoot: { x: number; y: number } | null = null;
  /** (RESISTENCIA) pulsos en curso: segundos desde que salieron */
  private pulses: number[] = [];
  private t = 0;
  private dead = false;
  /** (cambio 904) RESISTENCIA: dónde y de qué tamaño está el escudo (mundo), para que el aro de la figura vaya sobre él */
  shield: { cx: number; cy: number; r: number } | null = null;

  constructor(private scene: Phaser.Scene, private kind: PassiveId, private ch: Phaser.GameObjects.Container, private color: number) {
    this.g = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    if (kind === 'resistance') this.pulse();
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
  }

  /** EFECTO: aros y líneas curvas en espiral alrededor de la pelota; intensidad de ~25 % a 100 % a lo largo de la pausa */
  private drawSpin(g: Phaser.GameObjects.Graphics, p: number, v: ComboPauseView) {
    const k = Math.max(0.6, v.ballK) * 1.7; // (cambio 904, usuario) más grande, que se note
    const I = 0.25 + 0.75 * Math.min(1, p);
    const x = v.ballX;
    const y = v.ballY;
    g.setDepth(v.ballDepth + 1);
    const spin = this.t * (5 + 9 * I);
    // aros que se abren
    for (let i = 0; i < 2; i++) {
      const u = (this.t * (1.4 + 1.4 * I) + i / 2) % 1;
      g.lineStyle((2.5 * (1 - u) + 0.6) * k, this.color, 0.55 * I * (1 - u)).strokeCircle(x, y, (12 + u * 34) * k);
    }
    // líneas curvas (espiral): más y más largas con la intensidad
    const n = 3 + Math.round(4 * I);
    for (let b = 0; b < n; b++) {
      const a0 = spin + (b * Math.PI * 2) / n;
      const r0 = 13 * k;
      const r1 = (24 + 20 * I) * k;
      const pts: { x: number; y: number }[] = [];
      for (let j = 0; j <= 7; j++) {
        const u = j / 7;
        const r = r0 + (r1 - r0) * u;
        const a = a0 + u * 1.25;
        pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
      }
      g.lineStyle((4 + 3 * I) * k, this.color, 0.35 * I).strokePoints(pts, false);
      g.lineStyle((1.6 + 1.2 * I) * k, 0xffffff, 0.8 * I).strokePoints(pts, false);
    }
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
    this.g.destroy();
  }
}
