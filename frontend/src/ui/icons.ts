import Phaser from 'phaser';
import { C } from './theme';
import type { AbilityIcon } from '../logic/Abilities';
import { isDefensivePower, petOfDefensive } from '../domain/defensivePowers';

const pts = (a: number[]) => {
  const out: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < a.length; i += 2) out.push(new Phaser.Math.Vector2(a[i], a[i + 1]));
  return out;
};

/** Disco con relieve (base de los iconos de habilidad). */
export function drawDisc(g: Phaser.GameObjects.Graphics, R: number, color: number, dark: number) {
  g.fillStyle(C.outline).fillCircle(0, 4, R + 8);
  g.fillStyle(dark).fillCircle(0, 6, R);
  g.fillStyle(color).fillCircle(0, 0, R - 2);
  g.fillStyle(0xffffff, 0.3).fillEllipse(-R * 0.15, -R * 0.45, R * 1.2, R * 0.55);
}

/**
 * Icono del poder DESTELLO (domain/defensivePowers.ts), centrado en (0,0) con radio R: tres haces de luz que
 * convergen en una chispa de cuatro puntas (el teletransporte a la pelota).
 */
export function drawBlinkIcon(g: Phaser.GameObjects.Graphics, R: number) {
  const lines: [number, number, number][] = [[-0.68, -0.34, 0.1], [-0.82, 0, 0.14], [-0.68, 0.34, 0.1]];
  for (const [x0, y, wk] of lines) {
    g.lineStyle(R * wk + 6, C.outline).lineBetween(R * x0, R * y, R * 0.1, R * y * 0.35);
    g.lineStyle(R * wk, 0xffffff).lineBetween(R * x0, R * y, R * 0.1, R * y * 0.35);
  }
  const cx = R * 0.38;
  const star = [0, -0.62, 0.14, -0.14, 0.62, 0, 0.14, 0.14, 0, 0.62, -0.14, 0.14, -0.62, 0, -0.14, -0.14].map((v) => v * R * 0.8);
  g.fillStyle(C.outline).fillPoints(pts(star.map((v, i) => (i % 2 ? v * 1.2 : v * 1.2 + cx))), true);
  g.fillStyle(0xfff36b).fillPoints(pts(star.map((v, i) => (i % 2 ? v : v + cx))), true);
  g.fillStyle(0xffffff).fillCircle(cx, 0, R * 0.12);
}

/** Icono del poder SOMBRA: tu silueta clara y, detrás, su clon de sombra morado corriendo hacia delante. */
export function drawShadowIcon(g: Phaser.GameObjects.Graphics, R: number) {
  const body = (dx: number, col: number, a: number, k = 1) => {
    g.fillStyle(col, a).fillCircle(dx, -R * 0.36 * k, R * 0.2 * k); // cabeza
    g.fillStyle(col, a).fillRoundedRect(dx - R * 0.2 * k, -R * 0.14 * k, R * 0.4 * k, R * 0.5 * k, R * 0.12 * k); // cuerpo
    g.fillStyle(col, a).fillRoundedRect(dx - R * 0.2 * k, R * 0.32 * k, R * 0.14 * k, R * 0.3 * k, R * 0.06); // piernas
    g.fillStyle(col, a).fillRoundedRect(dx + R * 0.06 * k, R * 0.32 * k, R * 0.14 * k, R * 0.3 * k, R * 0.06);
  };
  // estela del clon
  for (let i = 0; i < 3; i++) g.lineStyle(R * 0.07, 0xd4bfff, 0.6 - i * 0.18).lineBetween(R * (0.15 + i * 0.12), -R * 0.1 + i * R * 0.18, R * (0.55 + i * 0.12), -R * 0.1 + i * R * 0.18);
  body(R * 0.32, 0x2a1450, 0.9, 1.05); // clon (oscuro, delante)
  g.lineStyle(R * 0.05, 0xb48cff, 1).strokeCircle(R * 0.32, -R * 0.38, R * 0.21);
  body(-R * 0.3, C.outline, 1, 1.12); // tú (contorno)
  body(-R * 0.3, 0xffffff, 1, 1);
}

/** Icono del poder SUPERSALTO: arco del salto con una flecha y la onda de choque en el suelo. */
export function drawJumpIcon(g: Phaser.GameObjects.Graphics, R: number) {
  // onda de choque al caer
  g.lineStyle(R * 0.1 + 4, C.outline).strokeEllipse(R * 0.3, R * 0.5, R * 0.9, R * 0.3);
  g.lineStyle(R * 0.1, 0xfff2c2).strokeEllipse(R * 0.3, R * 0.5, R * 0.9, R * 0.3);
  // arco del salto
  const arc = (w: number, col: number) => g.lineStyle(w, col).beginPath().arc(0, R * 0.35, R * 0.62, Math.PI * 1.05, Math.PI * 1.85).strokePath();
  arc(R * 0.16 + 6, C.outline);
  arc(R * 0.16, 0xffffff);
  // punta de flecha al final del arco, apuntando hacia abajo
  const ax = Math.cos(Math.PI * 1.85) * R * 0.62;
  const ay = R * 0.35 + Math.sin(Math.PI * 1.85) * R * 0.62;
  const tri = [ax - R * 0.22, ay - R * 0.05, ax + R * 0.2, ay - R * 0.12, ax + R * 0.06, ay + R * 0.28];
  g.fillStyle(C.outline).fillTriangle(tri[0] - 3, tri[1] - 3, tri[2] + 3, tri[3] - 3, tri[4], tri[5] + 4);
  g.fillStyle(0xffffff).fillTriangle(tri[0], tri[1], tri[2], tri[3], tri[4], tri[5]);
}

/** Icono del poder VOLTERETA: flecha circular (la vuelta) alrededor de una silueta pequeña. */
export function drawFlipIcon(g: Phaser.GameObjects.Graphics, R: number) {
  const cy = -R * 0.04;
  const arc = (w: number, col: number) => g.lineStyle(w, col).beginPath().arc(0, cy, R * 0.56, Math.PI * 0.2, Math.PI * 1.78).strokePath();
  arc(R * 0.2 + 6, C.outline);
  arc(R * 0.2, 0xffffff);
  // punta de flecha tangente al final del arco
  const a1 = Math.PI * 1.78;
  const ex = Math.cos(a1) * R * 0.56;
  const ey = cy + Math.sin(a1) * R * 0.56;
  const dx = -Math.sin(a1);
  const dy = Math.cos(a1);
  const tip = (L: number, W: number) => [
    new Phaser.Math.Vector2(ex + dx * L, ey + dy * L),
    new Phaser.Math.Vector2(ex - dy * W, ey + dx * W),
    new Phaser.Math.Vector2(ex + dy * W, ey - dx * W),
  ];
  g.fillStyle(C.outline).fillPoints(tip(R * 0.46, R * 0.34), true);
  g.fillStyle(0xffffff).fillPoints(tip(R * 0.34, R * 0.24), true);
  // silueta en el centro
  g.fillStyle(C.outline).fillCircle(0, -R * 0.2, R * 0.19);
  g.fillStyle(0xffffff).fillCircle(0, -R * 0.2, R * 0.13);
  g.fillStyle(C.outline).fillRoundedRect(-R * 0.17, -R * 0.02, R * 0.34, R * 0.4, R * 0.1);
  g.fillStyle(0xffffff).fillRoundedRect(-R * 0.12, R * 0.03, R * 0.24, R * 0.3, R * 0.07);
}

/** Icono del poder PATINAJE: bota con cuchilla y, detrás, las rayas azules del camino de hielo. */
export function drawSkateIcon(g: Phaser.GameObjects.Graphics, R: number) {
  for (let i = 0; i < 3; i++) g.lineStyle(R * 0.1, 0x9fe6ff, 0.95 - i * 0.25).lineBetween(-R * 0.9, R * (0.28 + i * 0.15), -R * 0.25, R * (0.28 + i * 0.15));
  const boot = [-0.12, -0.62, 0.3, -0.62, 0.32, -0.06, 0.66, 0.1, 0.66, 0.34, -0.12, 0.34].map((v) => v * R);
  const grow = (k: number) => boot.map((v, i) => (i % 2 ? v * k - R * 0.1 * (k - 1) : v * k));
  g.fillStyle(C.outline).fillPoints(pts(grow(1.14)), true);
  g.fillStyle(0xffffff).fillPoints(pts(boot), true);
  g.fillStyle(0xbfe9ff).fillRect(-R * 0.1, -R * 0.4, R * 0.36, R * 0.1);
  g.lineStyle(R * 0.14 + 4, C.outline).lineBetween(-R * 0.2, R * 0.5, R * 0.74, R * 0.5);
  g.lineStyle(R * 0.1, 0xbfe9ff).lineBetween(-R * 0.2, R * 0.5, R * 0.74, R * 0.5);
  g.lineStyle(R * 0.06, C.outline).lineBetween(0, R * 0.34, 0, R * 0.46).lineBetween(R * 0.5, R * 0.34, R * 0.5, R * 0.46);
}

/** Icono del poder RELÁMPAGO: un rayo azul neón en zigzag con líneas de velocidad y marcas en el suelo. */
export function drawLightningIcon(g: Phaser.GameObjects.Graphics, R: number) {
  for (const [y, w] of [[-0.3, 0.1], [0.05, 0.14], [0.4, 0.1]] as const) {
    g.lineStyle(R * w + 6, C.outline).lineBetween(-R * 0.95, R * y, -R * 0.45, R * y);
    g.lineStyle(R * w, 0x9fe6ff).lineBetween(-R * 0.95, R * y, -R * 0.45, R * y);
  }
  const bolt = [0.28, -0.95, -0.38, 0.08, -0.02, 0.08, -0.3, 0.95, 0.5, -0.2, 0.1, -0.2, 0.28, -0.95].map((v, i) => (i % 2 ? v * R * 0.92 : v * R * 0.92 + R * 0.12));
  g.fillStyle(C.outline).fillPoints(pts(bolt.map((v, i) => (i % 2 ? v : v + 0))), true);
  g.lineStyle(R * 0.14 + 6, C.outline).strokePoints(pts(bolt), true);
  g.fillStyle(0x2f9bff).fillPoints(pts(bolt), true);
  g.lineStyle(R * 0.07, 0xdff6ff).strokePoints(pts(bolt), true);
  g.fillStyle(0xffffff).fillCircle(R * 0.32, -R * 0.55, R * 0.07);
}

/** Icono del poder TIEMPO LENTO: un reloj violeta con la aguja larga arrastrando una estela que se estira (el tiempo se frena). */
export function drawSlowmoIcon(g: Phaser.GameObjects.Graphics, R: number) {
  const r = R * 0.74;
  // cuerpo del reloj: contorno, fondo y aro claro
  g.fillStyle(C.outline).fillCircle(0, 0, r + R * 0.12);
  g.fillStyle(0x2c2a78).fillCircle(0, 0, r);
  g.lineStyle(R * 0.1, 0xc9a4ff).strokeCircle(0, 0, r);
  // marcas de las horas
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = i % 3 === 0 ? 0.14 : 0.08;
    g.lineStyle(R * (i % 3 === 0 ? 0.07 : 0.04), 0xe9dcff).lineBetween(Math.cos(a) * r * (0.9 - len), Math.sin(a) * r * (0.9 - len), Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
  }
  // estela de la aguja larga: tres arcos que se apagan hacia atrás (la aguja va hacia las 12 → -90°)
  for (let i = 0; i < 3; i++) {
    g.lineStyle(R * 0.08, 0x9be7ff, 0.75 - i * 0.22);
    g.beginPath();
    g.arc(0, 0, r * (0.72 - i * 0.1), -Math.PI / 2 - 0.15 - i * 0.12, -Math.PI / 2 - 1.05 - i * 0.2, true);
    g.strokePath();
  }
  // agujas: la larga hacia las 12 y la corta hacia las 4
  g.lineStyle(R * 0.14 + 4, C.outline).lineBetween(0, 0, R * 0.26, R * 0.16).lineBetween(0, 0, 0, -r * 0.78);
  g.lineStyle(R * 0.1, 0xffffff).lineBetween(0, 0, 0, -r * 0.78);
  g.lineStyle(R * 0.1, 0xffd23f).lineBetween(0, 0, R * 0.26, R * 0.16);
  g.fillStyle(C.outline).fillCircle(0, 0, R * 0.13);
  g.fillStyle(0xffd23f).fillCircle(0, 0, R * 0.08);
}

/** Icono propio del botón METEORO: meteorito que cae en diagonal y golpea el suelo con una onda de impacto. */
export function drawMeteorIcon(g: Phaser.GameObjects.Graphics, R: number) {
  // cola: tres llamas que se afinan hacia arriba a la derecha (de donde viene)
  // (contorno oscuro y colores claros: se lee sobre el disco naranja del poder)
  // el ancho va perpendicular a la cola (que sale hacia arriba a la derecha); fillTriangle directo
  const tail = (col: number, w: number, tip: number) =>
    g.fillStyle(col, 1).fillTriangle(-R * 0.22 + R * w * 0.5, R * 0.2 + R * w * 0.5, R * tip, -R * tip, -R * 0.22 - R * w * 0.5, R * 0.2 - R * w * 0.5);
  tail(C.outline, 0.66, 0.84);
  tail(0xffd23f, 0.54, 0.76);
  tail(0xfff1a8, 0.36, 0.7);
  tail(0xffffff, 0.18, 0.6);
  // bola: contorno, fuego y núcleo claro
  g.fillStyle(C.outline).fillCircle(-R * 0.22, R * 0.2, R * 0.44);
  g.fillStyle(0xc8250a).fillCircle(-R * 0.22, R * 0.2, R * 0.36);
  g.fillStyle(0xff7a1a).fillCircle(-R * 0.26, R * 0.24, R * 0.26);
  g.fillStyle(0xffe68a).fillCircle(-R * 0.3, R * 0.28, R * 0.13);
  // onda de choque bajo el punto de caída: le da una silueta distinta al botón de Relámpago.
  g.lineStyle(R * 0.16 + 5, C.outline).beginPath().arc(-R * 0.3, R * 0.54, R * 0.48, Math.PI * 1.12, Math.PI * 1.88).strokePath();
  g.lineStyle(R * 0.1, 0xffd23f).beginPath().arc(-R * 0.3, R * 0.54, R * 0.48, Math.PI * 1.12, Math.PI * 1.88).strokePath();
  // chispas del impacto
  for (const [x, y, size] of [[-0.78, 0.38, 0.08], [-0.58, 0.72, 0.06], [0.05, 0.58, 0.07], [0.42, -0.1, 0.07], [0.1, -0.42, 0.06]] as const) {
    g.fillStyle(C.outline).fillRect(R * x - R * size * 0.7, R * y - R * size * 0.7, R * size * 1.4, R * size * 1.4);
    g.fillStyle(0xffe68a).fillRect(R * x - R * size * 0.35, R * y - R * size * 0.35, R * size * 0.7, R * size * 0.7);
  }
}

/** Icono de un poder del DEFENSIVO que no es el DASH (DESTELLO, SOMBRA, SUPERSALTO, VOLTERETA, PATINAJE, RELÁMPAGO, METEORO). */

export function drawDefensiveIcon(g: Phaser.GameObjects.Graphics, id: string, R: number) {
  if (id === 'shadow') drawShadowIcon(g, R);
  else if (id === 'jump') drawJumpIcon(g, R);
  else if (id === 'flip') drawFlipIcon(g, R);
  else if (id === 'skate') drawSkateIcon(g, R);
  else if (id === 'lightning') drawLightningIcon(g, R);
  else if (id === 'slowmo') drawMeteorIcon(g, R); // (09-12-2026) METEORO (antes el reloj de TIEMPO LENTO: drawSlowmoIcon)
  else if (id === 'wings') {
    // (03-12-2026) ALAS DE FUEGO: dos alas de llama abiertas (rojo, naranja y amarillo) con el centro brillante
    const wing = [[0, 0], [0.2, -0.3], [0.5, -0.55], [0.82, -0.62], [0.68, -0.4], [0.8, -0.3], [0.6, -0.18], [0.66, -0.04], [0.36, 0.06], [0.14, 0.12]];
    for (const [sc, col] of [[1, 0xff4a12], [0.74, 0xff9a24], [0.46, 0xffe27a]] as const) {
      for (const side of [-1, 1]) g.fillStyle(col, 1).fillPoints(wing.map(([x, y]) => ({ x: side * x * R * sc, y: (y + 0.16) * R * sc })), true);
    }
    g.fillStyle(0xffffff, 1).fillCircle(0, R * 0.12, R * 0.12);
  }
  else if (id === 'flash') {
    g.lineStyle(R * 0.08, 0xe2bcff, 0.9).strokeCircle(0, 0, R * 0.72);
    g.fillStyle(0xffffff, 1).fillPoints([
      { x: 0, y: -R * 0.57 }, { x: R * 0.16, y: -R * 0.16 },
      { x: R * 0.57, y: 0 }, { x: R * 0.16, y: R * 0.16 },
      { x: 0, y: R * 0.57 }, { x: -R * 0.16, y: R * 0.16 },
      { x: -R * 0.57, y: 0 }, { x: -R * 0.16, y: -R * 0.16 },
    ], true);
  }
  else if (isDefensivePower(id) && petOfDefensive(id)) {
    // (usuario) EMBESTIDA del PERRO: huella (almohadilla y 4 dedos), con borde oscuro
    const pad = (x: number, y: number, rx: number, ry: number) => {
      g.fillStyle(0x3a1d06, 1).fillEllipse(x * R, y * R, (rx + 0.07) * 2 * R, (ry + 0.07) * 2 * R);
      g.fillStyle(0xffffff, 1).fillEllipse(x * R, y * R, rx * 2 * R, ry * 2 * R);
    };
    pad(0, 0.22, 0.3, 0.25);
    for (const [x, y] of [[-0.42, -0.12], [-0.16, -0.38], [0.16, -0.38], [0.42, -0.12]] as const) pad(x, y, 0.12, 0.15);
  }
  else drawBlinkIcon(g, R);
}

/** Dibuja el icono de una habilidad centrado en (0,0) con radio de referencia R. */
export function drawAbilityIcon(g: Phaser.GameObjects.Graphics, icon: AbilityIcon, R: number) {
  if (icon === 'dash') {
    // silueta que se desvanece + portal
    g.lineStyle(8, C.outline).strokeEllipse(R * 0.18, R * 0.42, R * 1.0, R * 0.36);
    g.lineStyle(4, 0xe6d2ff).strokeEllipse(R * 0.18, R * 0.42, R * 1.0, R * 0.36);
    const s = R / 50;
    const bolt = [-6, -34, 16, -34, 4, -8, 20, -8, -12, 34, -2, 4, -18, 4].map((v) => v * s * 0.85);
    g.fillStyle(C.outline).fillPoints(pts(bolt.map((v, i) => v * 1.2 + (i % 2 ? 1 : 0))), true);
    g.fillStyle(0xfff36b).fillPoints(pts(bolt), true);
    for (let i = 0; i < 3; i++) g.fillStyle(0xffffff, 0.7 - i * 0.2).fillCircle(-R * 0.55 - i * R * 0.13, -R * 0.2 + i * R * 0.18, R * 0.07);
  } else if (icon === 'smash') {
    // llama
    const flame = [0, -0.85, 0.35, -0.35, 0.55, 0.15, 0.4, 0.6, 0, 0.8, -0.4, 0.6, -0.55, 0.15, -0.3, -0.25, -0.15, 0.05].map((v) => v * R * 0.8);
    g.fillStyle(C.outline).fillPoints(pts(flame.map((v) => v * 1.18)), true);
    g.fillStyle(0xff6a1e).fillPoints(pts(flame), true);
    g.fillStyle(0xffd23f).fillPoints(pts(flame.map((v, i) => v * 0.55 + (i % 2 ? R * 0.2 : 0))), true);
    g.fillStyle(C.outline).fillCircle(0, R * 0.42, R * 0.24);
    g.fillStyle(0xd7f53a).fillCircle(0, R * 0.42, R * 0.18);
  } else if (icon === 'serveSpin') {
    // pelota con flecha curva (saque con efecto)
    const cx = -R * 0.05;
    const cy = R * 0.05;
    const r = R * 0.62;
    const a0 = Math.PI * 1.05;
    const a1 = Math.PI * 1.8;
    g.lineStyle(R * 0.14 + 6, C.outline).beginPath().arc(cx, cy, r, a0, a1).strokePath();
    g.lineStyle(R * 0.14, 0xffffff).beginPath().arc(cx, cy, r, a0, a1).strokePath();
    // punta de flecha tangente al final del arco
    const ex = cx + Math.cos(a1) * r;
    const ey = cy + Math.sin(a1) * r;
    const dx = -Math.sin(a1);
    const dy = Math.cos(a1);
    const tip = (L: number, W: number) => [
      new Phaser.Math.Vector2(ex + dx * L, ey + dy * L),
      new Phaser.Math.Vector2(ex - dy * W, ey + dx * W),
      new Phaser.Math.Vector2(ex + dy * W, ey - dx * W),
    ];
    g.fillStyle(C.outline).fillPoints(tip(R * 0.42, R * 0.3), true);
    g.fillStyle(0xffffff).fillPoints(tip(R * 0.3, R * 0.2), true);
    g.fillStyle(C.outline).fillCircle(-R * 0.08, R * 0.16, R * 0.36);
    g.fillStyle(0xd7f53a).fillCircle(-R * 0.08, R * 0.16, R * 0.29);
    g.lineStyle(3, 0xffffff, 0.9).beginPath().arc(-R * 0.37, R * 0.16, R * 0.27, -0.9, 0.9).strokePath();
  } else if (icon === 'serveRacket') {
    // raqueta inclinada con la pelota (saque normal)
    const rot = (x: number, y: number) => {
      const a = -0.7;
      return new Phaser.Math.Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    };
    // mango
    const h0 = rot(0, R * 0.12);
    const h1 = rot(0, R * 0.78);
    g.lineStyle(R * 0.2 + 6, C.outline).lineBetween(h0.x, h0.y, h1.x, h1.y);
    g.lineStyle(R * 0.2, 0x7a3b12).lineBetween(h0.x, h0.y, h1.x, h1.y);
    // marco y cuerdas
    const pts2: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const p = rot(Math.cos(a) * R * 0.38, -R * 0.2 + Math.sin(a) * R * 0.5);
      pts2.push(p);
    }
    g.fillStyle(C.outline).fillPoints(pts2.map((p) => new Phaser.Math.Vector2(p.x * 1.12, p.y * 1.12 - R * 0.02)), true);
    g.fillStyle(0xffffff).fillPoints(pts2.map((p) => new Phaser.Math.Vector2(p.x * 1.0, p.y * 1.0)), true);
    g.fillStyle(0xfff0c2).fillPoints(pts2.map((p) => new Phaser.Math.Vector2(p.x * 0.82, p.y * 0.82)), true);
    g.lineStyle(2, 0xc9a45a, 0.9);
    for (let k = -2; k <= 2; k++) {
      const a = rot(k * R * 0.11, -R * 0.62);
      const b = rot(k * R * 0.11, R * 0.2);
      g.lineBetween(a.x, a.y, b.x, b.y);
      const c1 = rot(-R * 0.3, -R * 0.2 + k * R * 0.14);
      const c2 = rot(R * 0.3, -R * 0.2 + k * R * 0.14);
      g.lineBetween(c1.x, c1.y, c2.x, c2.y);
    }
    // pelota
    g.fillStyle(C.outline).fillCircle(R * 0.5, R * 0.46, R * 0.25);
    g.fillStyle(0xd7f53a).fillCircle(R * 0.5, R * 0.46, R * 0.19);
    g.fillStyle(0xffffff, 0.7).fillCircle(R * 0.44, R * 0.4, R * 0.05);
  } else if (icon === 'servePower') {
    // pelota con líneas de velocidad (saque fuerte)
    for (let i = 0; i < 3; i++) {
      const y = -R * 0.28 + i * R * 0.28;
      const x0 = -R * (0.8 - (i === 1 ? 0.1 : 0));
      g.lineStyle(R * 0.11 + 6, C.outline).lineBetween(x0, y, -R * 0.15, y);
      g.lineStyle(R * 0.11, 0xffffff).lineBetween(x0, y, -R * 0.15, y);
    }
    g.fillStyle(C.outline).fillCircle(R * 0.24, 0, R * 0.42);
    g.fillStyle(0xd7f53a).fillCircle(R * 0.24, 0, R * 0.34);
    g.lineStyle(3, 0xffffff, 0.9).beginPath().arc(R * 0.56, 0, R * 0.3, Math.PI - 0.9, Math.PI + 0.9).strokePath();
    g.fillStyle(0xffffff, 0.6).fillCircle(R * 0.12, -R * 0.14, R * 0.1);
  } else {
    // candado
    g.lineStyle(R * 0.16 + 4, C.outline).beginPath().arc(0, -R * 0.12, R * 0.3, Math.PI, 0).strokePath();
    g.lineStyle(R * 0.16, 0xd8dbe6).beginPath().arc(0, -R * 0.12, R * 0.3, Math.PI, 0).strokePath();
    g.fillStyle(C.outline).fillRoundedRect(-R * 0.5, -R * 0.15, R, R * 0.75, R * 0.15);
    g.fillStyle(0xffcc2e).fillRoundedRect(-R * 0.42, -R * 0.08, R * 0.84, R * 0.6, R * 0.12);
    g.fillStyle(C.outline).fillCircle(0, R * 0.18, R * 0.1);
  }
}


/**
 * Icono de ADVERTENCIA (triángulo con "!"), centrado en (0, 0) del Graphics; `s` = mitad del alto (~radio). Triángulo del color dado
 * con borde oscuro y el signo en azul marino (21-11-2026: aviso de RAQUETA).
 */
export function drawWarningIcon(g: Phaser.GameObjects.Graphics, s: number, color = 0xffd23f) {
  const o = Math.max(2, s * 0.22); // grosor del borde
  g.fillStyle(0x0a1638, 1).fillTriangle(0, -s - o * 1.4, s * 1.15 + o * 1.3, s * 0.85 + o * 0.8, -s * 1.15 - o * 1.3, s * 0.85 + o * 0.8);
  g.fillStyle(color, 1).fillTriangle(0, -s, s * 1.15, s * 0.85, -s * 1.15, s * 0.85);
  g.fillStyle(0x0a1638, 1).fillRoundedRect(-s * 0.13, -s * 0.4, s * 0.26, s * 0.7, s * 0.1).fillCircle(0, s * 0.56, s * 0.15);
}
