import type Phaser from 'phaser';

/**
 * (03-12-2026, rendimiento: "se pega PERSONALIZAR con la demo EN ACCIÓN") Rectángulos redondeados y círculos LIVIANOS para Graphics.
 * Phaser (WebGL) vuelve a teselar los Graphics en CADA fotograma y cada arco lo hace con 100 puntos (fillRoundedRect = 4 arcos = ~400 puntos,
 * strokeRoundedRect otros tantos tramos). Aquí cada esquina lleva `seg` tramos (6 → error < 0,2 px con radios de ~20): mismo dibujo con ~12 veces
 * menos puntos. Para Graphics que se ven mucho rato (cuadrícula de los diálogos, marcos de rareza).
 */
export function roundRectPoints(x: number, y: number, w: number, h: number, r: number, seg = 6): { x: number; y: number }[] {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  const pts: { x: number; y: number }[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
    }
  };
  corner(x + rr, y + rr, Math.PI); // arriba izquierda
  corner(x + w - rr, y + rr, Math.PI * 1.5); // arriba derecha
  corner(x + w - rr, y + h - rr, 0); // abajo derecha
  corner(x + rr, y + h - rr, Math.PI / 2); // abajo izquierda
  return pts;
}

/** Relleno de un rectángulo redondeado (con el fillStyle actual). */
export function fillRoundRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number) {
  if (r <= 0) return g.fillRect(x, y, w, h);
  return g.fillPoints(roundRectPoints(x, y, w, h, r), true);
}

/** Borde de un rectángulo redondeado (con el lineStyle actual). */
export function strokeRoundRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number) {
  if (r <= 0) return g.strokeRect(x, y, w, h);
  return g.strokePoints(roundRectPoints(x, y, w, h, r), true, true);
}

/** Borde de un arco (de `a0` a `a1`, radianes) con pocos tramos: los Graphics que se redibujan en cada fotograma (auras, esferas). */
export function strokeArcLite(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a0: number, a1: number) {
  const n = Math.max(6, Math.min(48, Math.round((Math.abs(a1 - a0) / (Math.PI * 2)) * Math.max(16, r * 1.2))));
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    if (i === 0) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  return g.strokePath();
}

/** Borde de un círculo con pocos tramos (cerrado). */
export function strokeCircleLite(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  const n = Math.max(16, Math.min(48, Math.round(r * 1.2)));
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (i === 0) g.moveTo(x + r, y);
    else g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  return g.strokePath();
}

/** Círculo relleno con pocos tramos (según su radio; 12 a 48). */
export function fillCircleLite(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  const n = Math.max(12, Math.min(48, Math.round(r * 1.2)));
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
  }
  return g.fillPoints(pts, true);
}
