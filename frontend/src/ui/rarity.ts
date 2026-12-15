import type Phaser from 'phaser';
import type { ItemRarity } from '../domain/shopCatalog';
import { strokeRoundRect } from './roundRect';

/**
 * MARCO DE RAREZA (usuario, 14-11-2026): la rareza se ve con el marco (sin escribir "normal / especial / épica / legendaria").
 * Va en las tarjetas de la Tienda y en los huecos de los diálogos donde se equipa (Personalización). Solo Graphics estáticos (sin tweens:
 * la Tienda ya fue lenta).
 *
 * (16-11-2026, rediseño: "se ven feas las rarezas") Marco con relieve, como de juego móvil:
 *   - borde de 3 capas: sombra oscura por fuera, el color de la rareza y un filo claro por dentro, con brillo arriba;
 *   - `tint` (tarjetas de la Tienda): el fondo se tiñe del color de la rareza desde abajo (degradado) y lleva una franja de luz arriba;
 *   - una gema en el centro del borde de arriba (rombo del color de la rareza) que la identifica de un vistazo;
 *   - adornos que crecen con la rareza: especial = muescas en las esquinas de arriba; épica = gemas en las 4 esquinas;
 *     legendaria = gemas doradas grandes en las 4 esquinas, fondo dorado con brillo diagonal y doble brillo exterior (sin corona, 12-2026).
 */
export const RARITY_STYLE: Record<ItemRarity, { main: number; light: number; dark: number; width: number; glow: number; inner: boolean; studs: boolean }> = {
  default: { main: 0x9fb0cf, light: 0xe9f0fb, dark: 0x2a3550, width: 3.5, glow: 0, inner: true, studs: false },
  especial: { main: 0x2fd0ff, light: 0xd2f8ff, dark: 0x0a3e5c, width: 4.5, glow: 0.22, inner: true, studs: false },
  epica: { main: 0xb455ff, light: 0xecd2ff, dark: 0x3a1066, width: 5, glow: 0.32, inner: true, studs: true },
  legendaria: { main: 0xffc12e, light: 0xfff4c2, dark: 0x6a4300, width: 6, glow: 0.45, inner: true, studs: true },
  // (13-12-2026, usuario) APOCALIPSIS: rojo y negro, más grueso y con más brillo que la legendaria
  apocalipsis: { main: 0xff2a14, light: 0xffb08a, dark: 0x120000, width: 7, glow: 0.6, inner: true, studs: true },
};

const TIER: Record<ItemRarity, number> = { default: 0, especial: 1, epica: 2, legendaria: 3, apocalipsis: 4 };

/** Rombo (gema) centrado en (cx, cy) de medio ancho `r`, con su brillo. */
function gem(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, S: (typeof RARITY_STYLE)[ItemRarity]) {
  const pts = (k: number) => [
    { x: cx, y: cy - r * k },
    { x: cx + r * 0.8 * k, y: cy },
    { x: cx, y: cy + r * k },
    { x: cx - r * 0.8 * k, y: cy },
  ];
  g.fillStyle(S.dark, 1).fillPoints(pts(1.35), true);
  g.fillStyle(S.main, 1).fillPoints(pts(1), true);
  // faceta clara arriba a la izquierda y punto de brillo
  g.fillStyle(S.light, 0.9).fillPoints([{ x: cx, y: cy - r }, { x: cx, y: cy }, { x: cx - r * 0.8, y: cy }], true);
  g.fillStyle(0xffffff, 0.95).fillCircle(cx - r * 0.25, cy - r * 0.4, Math.max(1, r * 0.18));
}

/**
 * Dibuja el marco de `rarity` sobre el rectángulo (x, y, w, h) de esquinas `r`. `tint` = además tiñe el fondo (tarjetas de la Tienda; va
 * debajo del contenido: dibujar en el Graphics del fondo).
 */
export function drawRarityFrame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, rarity: ItemRarity, tint = false, soft = false, noGlow = false) {
  // soft (huecos chicos de las listas): marco más leve: borde más fino, casi sin brillo exterior y sin gemas en las esquinas ni corona
  const B = RARITY_STYLE[rarity];
  const S = soft ? { ...B, width: Math.max(2.5, B.width * 0.6), glow: B.glow * 0.25, studs: false } : B;
  const t = TIER[rarity];
  if (tint) {
    // degradado desde abajo: capas apiladas, cada una algo más baja y del color de la rareza
    const bands = 7;
    for (let i = 0; i < bands; i++) {
      const top = y + h * (0.3 + (0.7 * i) / bands);
      g.fillStyle(S.main, 0.035 + t * 0.01).fillRoundedRect(x + 2, top, w - 4, y + h - 2 - top, { tl: 0, tr: 0, bl: r - 2, br: r - 2 });
    }
    // (usuario) LEGENDARIA: fondo más dorado (capas extra de oro) y un destello diagonal; todo estático (la tarjeta se hornea a textura)
    if (t === 3) {
      const gold = 0xffc12e;
      for (let i = 0; i < bands; i++) {
        const top = y + h * (0.12 + (0.88 * i) / bands);
        g.fillStyle(gold, 0.09).fillRoundedRect(x + 2, top, w - 4, y + h - 2 - top, { tl: 0, tr: 0, bl: r - 2, br: r - 2 });
      }
      g.fillStyle(0xfff4c2, 0.13).fillRoundedRect(x + 4, y + 4, w - 8, h * 0.3, { tl: r - 4, tr: r - 4, bl: 0, br: 0 });
      // destello diagonal (dos franjas de luz)
      const d = h * 0.35;
      for (const [off, wd, al] of [[0.3, 0.14, 0.13], [0.5, 0.05, 0.16]] as const) {
        const x0 = x + w * off;
        g.fillStyle(0xffffff, al).fillPoints([{ x: x0 + d, y: y + 6 }, { x: x0 + d + w * wd, y: y + 6 }, { x: x0 + w * wd, y: y + h - 6 }, { x: x0, y: y + h - 6 }].map((q) => ({ x: Math.min(x + w - 6, Math.max(x + 6, q.x)), y: q.y })), true);
      }
      // chispas
      for (const [fx, fy, fr] of [[0.18, 0.2, 2.2], [0.82, 0.32, 2.6], [0.7, 0.78, 2], [0.28, 0.7, 1.6]] as const) g.fillStyle(0xffffff, 0.8).fillCircle(x + w * fx, y + h * fy, fr);
    }
    // (13-12-2026, usuario) APOCALIPSIS: fondo NEGRO que arde desde abajo (rojo), vetas de magma y brasas; más que la legendaria. Estático
    if (t === 4) {
      g.fillStyle(0x070000, 0.72).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, r - 2);
      for (let i = 0; i < bands; i++) {
        const top = y + h * (0.35 + (0.65 * i) / bands);
        g.fillStyle(0xff2a14, 0.07).fillRoundedRect(x + 2, top, w - 4, y + h - 2 - top, { tl: 0, tr: 0, bl: r - 2, br: r - 2 });
      }
      g.fillStyle(0xff6a1a, 0.16).fillRoundedRect(x + 4, y + h * 0.82, w - 8, h * 0.18 - 4, { tl: 0, tr: 0, bl: r - 4, br: r - 4 });
      // vetas de magma (grietas en zigzag)
      for (const [fx0, fy0, dx, dy] of [[0.1, 0.62, 0.22, 0.3], [0.9, 0.55, -0.24, 0.34], [0.5, 0.92, 0.06, -0.3]] as const) {
        const pts: { x: number; y: number }[] = [];
        for (let k = 0; k <= 5; k++) pts.push({ x: x + w * (fx0 + (dx * k) / 5 + (k % 2 ? 0.035 : -0.02)), y: y + h * (fy0 + (dy * k) / 5) });
        for (let k = 1; k < pts.length; k++) {
          g.lineStyle(5, 0xff2a14, 0.35).lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
          g.lineStyle(2, 0xffb04a, 0.9).lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
        }
      }
      // brasas
      for (const [fx, fy, fr] of [[0.15, 0.25, 2.4], [0.84, 0.18, 2.8], [0.72, 0.72, 2.2], [0.3, 0.8, 1.8], [0.55, 0.12, 1.6]] as const) {
        g.fillStyle(0xff3a14, 0.5).fillCircle(x + w * fx, y + h * fy, fr * 2.2);
        g.fillStyle(0xffd27a, 0.95).fillCircle(x + w * fx, y + h * fy, fr);
      }
    }
    // franja de luz arriba (cristal)
    g.fillStyle(S.light, 0.07 + t * 0.02).fillRoundedRect(x + 4, y + 4, w - 8, Math.min(30, h * 0.16), { tl: r - 4, tr: r - 4, bl: 6, br: 6 });
  }
  // brillo exterior (doble en la legendaria)
  // (03-12-2026, rendimiento) bordes LIVIANOS (ui/roundRect.ts): Phaser vuelve a teselar los Graphics en cada fotograma y strokeRoundedRect usa
  // ~400 tramos por borde (aquí van hasta 5 por hueco). Mismo dibujo
  if (S.glow && !noGlow) {
    strokeRoundRect(g.lineStyle(S.width + 8, S.main, S.glow * 0.6), x - 2, y - 2, w + 4, h + 4, r + 2);
    if (t >= 3) strokeRoundRect(g.lineStyle(S.width + 16, S.main, t === 4 ? 0.2 : 0.12), x - 4, y - 4, w + 8, h + 8, r + 4);
    if (t === 4) strokeRoundRect(g.lineStyle(S.width + 26, 0xff2a14, 0.08), x - 7, y - 7, w + 14, h + 14, r + 7); // APOCALIPSIS: triple halo rojo
  }
  // borde de 3 capas: sombra, color y filo claro
  strokeRoundRect(g.lineStyle(S.width + 3, S.dark, 1), x, y, w, h, r);
  strokeRoundRect(g.lineStyle(S.width, S.main, 1), x, y, w, h, r);
  const o = S.width / 2 + 1.5;
  if (S.inner) strokeRoundRect(g.lineStyle(1.5, S.light, 0.85), x + o, y + o, w - o * 2, h - o * 2, Math.max(2, r - o));
  // brillo del borde de arriba
  g.lineStyle(Math.max(1.5, S.width * 0.45), 0xffffff, 0.35 + t * 0.08).lineBetween(x + r, y - S.width * 0.15, x + w - r, y - S.width * 0.15);

  const small = Math.min(w, h) < 120; // huecos de los diálogos: adornos más chicos
  // muescas (especial) / gemas (épica y legendaria) en las esquinas
  const co = Math.max(6, r * 0.42);
  if (t === 1) {
    for (const [cx, cy] of [[x + co, y + co], [x + w - co, y + co]] as const) {
      g.fillStyle(S.dark, 1).fillCircle(cx, cy, small ? 3.5 : 4.5);
      g.fillStyle(S.light, 1).fillCircle(cx, cy, small ? 2 : 2.6);
    }
  } else if (S.studs) {
    const gr = (small ? 4 : 5.5) + (t >= 3 ? 1.5 : 0) + (t === 4 ? 1 : 0);
    for (const [cx, cy] of [[x + co, y + co], [x + w - co, y + co], [x + co, y + h - co], [x + w - co, y + h - co]] as const) gem(g, cx, cy, gr, S);
  }
  // gema central arriba (sello de la rareza); la legendaria lleva corona
  if (!small) {
    gem(g, x + w / 2, y, soft ? 4.5 : 7 + t * 1.2, S);
  }
}
