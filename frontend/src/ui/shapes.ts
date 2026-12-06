import Phaser from 'phaser';

/** Polígono con esquinas redondeadas (curva cuadrática en cada vértice), listo para fill/strokePoints. */
export function roundedPoly(pts: [number, number][], r: number, steps = 6): Phaser.Math.Vector2[] {
  const out: Phaser.Math.Vector2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[i];
    const [ax, ay] = pts[(i - 1 + n) % n];
    const [bx, by] = pts[(i + 1) % n];
    const la = Math.hypot(ax - px, ay - py);
    const lb = Math.hypot(bx - px, by - py);
    const ra = Math.min(r, la / 2);
    const rb = Math.min(r, lb / 2);
    const s = { x: px + ((ax - px) / la) * ra, y: py + ((ay - py) / la) * ra };
    const e = { x: px + ((bx - px) / lb) * rb, y: py + ((by - py) / lb) * rb };
    for (let t = 0; t <= steps; t++) {
      const u = t / steps;
      const x = (1 - u) * (1 - u) * s.x + 2 * (1 - u) * u * px + u * u * e.x;
      const y = (1 - u) * (1 - u) * s.y + 2 * (1 - u) * u * py + u * u * e.y;
      out.push(new Phaser.Math.Vector2(x, y));
    }
  }
  return out;
}

/** Recorta la franja de brillo en los bordes laterales. */
function clipBandX(pts: { x: number; y: number }[], xMin: number, xMax: number): { x: number; y: number }[] {
  const clip = (poly: { x: number; y: number }[], inside: (p: { x: number; y: number }) => boolean, cut: (a: { x: number; y: number }, b: { x: number; y: number }) => { x: number; y: number }) => {
    const out: { x: number; y: number }[] = [];
    poly.forEach((cur, i) => {
      const prev = poly[(i + poly.length - 1) % poly.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    });
    return out;
  };
  const at = (xv: number) => (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: xv, y: a.y + ((b.y - a.y) * (xv - a.x)) / (b.x - a.x) });
  let r = clip(pts, (p) => p.x >= xMin, at(xMin));
  if (r.length) r = clip(r, (p) => p.x <= xMax, at(xMax));
  return r;
}

/** Destello diagonal blanco, recortado dentro de una tarjeta centrada. */
export function drawCardShine(g: Phaser.GameObjects.Graphics, width: number, height: number, progress: number, opacity = 0.17) {
  g.clear();
  if (progress <= 0 || progress >= 1) return;
  const xMin = -width / 2 + 12;
  const xMax = width / 2 - 12;
  const yTop = -height / 2 + 8;
  const yBot = height / 2 - 8;
  const band = 64;
  const slant = 46;
  const x = xMin - band - slant + (xMax - xMin + band + slant * 2) * progress;
  const pts = clipBandX([
    { x: x + slant, y: yTop }, { x: x + slant + band, y: yTop },
    { x: x + band, y: yBot }, { x, y: yBot },
  ], xMin, xMax);
  if (pts.length > 2) g.fillStyle(0xffffff, opacity).fillPoints(pts, true);
}
