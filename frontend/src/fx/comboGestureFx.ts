import Phaser from 'phaser';

/**
 * (cambio 895-896, usuario) FIGURAS DEL GESTO DEL COMBO hechas solo de CÍRCULOS (sin líneas): círculos rellenos del color de la pasiva que
 * bajan desde arriba, uno tras otro (165 ms entre uno y otro con 3; ~0,5 s en total), y se acomodan formando la figura con un pequeño pulso.
 * Al completarla, los círculos brillan y aparece la mira; si falla, se separan suavemente y se apagan (el COMBO sale debilitado).
 *   AGILIDAD: rayo en zigzag (cambio 917; antes triángulo) · PRECISIÓN: X · FUERZA: flecha hacia arriba (cambio 914; antes V invertida) · RESISTENCIA: aro · EFECTO: flecha curva, ')' o '(' según tu lado (cambio 915; antes cuadrado) (cambio 910: antes PRECISIÓN cuadrado y EFECTO X) (cada figura, con varios círculos en su contorno)
 * Solo dibujo (Graphics que se redibuja mientras dura la pausa del COMBO); la lógica del gesto está en MatchScene.
 */
export type GestureShape = 'x' | 'square' | 'v' | 'circle' | 'triangle' | 'arrow' | 'curveR' | 'curveL' | 'bolt';
/** (cambio 915) figuras de DOS deslizamientos (palo y cabeza), uno por trazo */
export const isArrowShape = (s: GestureShape) => s === 'arrow' || s === 'curveR' || s === 'curveL';

type Pt = { x: number; y: number };
export interface ShapeLayout {
  /** círculos, en píxeles de pantalla sin zoom, respecto del centro de la figura (en el orden en que aparecen: siguiendo el trazo) */
  dots: Pt[];
  /** recorrido de la mano: uno o más trazos (vértices) */
  strokes: Pt[][];
  /** radio de cada círculo */
  r: number;
  /** (cambio 914) a qué trazos pertenece cada círculo (el vértice que comparten dos trazos, en los dos) */
  dotStrokes: number[][];
}

/**
 * (cambio 898, usuario: "la idea es que sean VARIOS círculos que formen la figura, un poco más grande") los círculos van a lo largo de todo el
 * contorno de la figura, cada ~`gap` px (en cada esquina hay uno), no solo en las esquinas.
 */
function dotsAlong(strokes: Pt[][], gap: number): { dots: Pt[]; dotStrokes: number[][] } {
  const out: Pt[] = [];
  const owners: number[][] = [];
  let si = 0;
  const add = (p: Pt) => {
    const k = out.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < gap * 0.5);
    if (k < 0) {
      out.push(p);
      owners.push([si]);
    } else if (!owners[k].includes(si)) owners[k].push(si);
  };
  for (const [idx, s] of strokes.entries()) {
    si = idx;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1];
      const b = s[i];
      const k = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / gap));
      for (let j = 0; j < k; j++) add({ x: a.x + ((b.x - a.x) * j) / k, y: a.y + ((b.y - a.y) * j) / k });
    }
    add(s[s.length - 1]);
  }
  return { dots: out, dotStrokes: owners };
}

/** `ringPx` (cambio 904): radio del ARO en px de pantalla (el del escudo de RESISTENCIA); sin él, el de siempre */
export function shapeLayout(shape: GestureShape, big = false, ringPx?: number): ShapeLayout {
  const K = big ? 1.25 : 1;
  const r = Math.round(12 * K); // (cambio 902, usuario) círculos más grandes en todas las figuras (antes 9)
  const gap = 35 * K; // (cambio 900, usuario) un poco menos de círculos (antes 24); (cambio 902) 35 con los círculos más grandes
  const make = (strokes: Pt[][], g = gap): ShapeLayout => {
    const sc = strokes.map((s) => s.map((p) => ({ x: p.x * K, y: p.y * K })));
    return { r, strokes: sc, ...dotsAlong(sc, g) };
  };
  if (shape === 'triangle') {
    const h = 64;
    const top = { x: 0, y: -h };
    return make([[top, { x: h * 1.05, y: h * 0.8 }, { x: -h * 1.05, y: h * 0.8 }, top]]);
  }
  if (shape === 'square') {
    const a = 44 * 1.05; // (17-12-2026, usuario) un 5 % más grande
    return make([[{ x: -a, y: -a }, { x: a, y: -a }, { x: a, y: a }, { x: -a, y: a }, { x: -a, y: -a }]]);
  }
  if (shape === 'v') {
    // V INVERTIDA (Λ): abajo a la izquierda, arriba al centro, abajo a la derecha
    return make([[{ x: -50, y: 42 }, { x: 0, y: -46 }, { x: 50, y: 42 }]]);
  }
  if (shape === 'arrow') {
    // (cambio 914, usuario) FUERZA: FLECHA hacia arriba en DOS deslizamientos: el palo (de abajo a la punta) y la cabeza (Λ); la punta es de los dos
    // (usuario) palo más largo, con los mismos círculos que la flecha curva de EFECTO (la cola baja hasta y 87)
    const tip = { x: 0, y: -52 };
    return make([[{ x: 0, y: 87 }, tip], [{ x: -40, y: -10 }, tip, { x: 40, y: -10 }]]);
  }
  if (shape === 'bolt') {
    // (cambio 917, usuario) AGILIDAD: RAYO en zigzag (⚡), UN solo deslizamiento: de arriba a la derecha, baja a la izquierda, cruza a la
    // derecha y baja a la punta de abajo a la izquierda
    // (usuario: "le faltan círculos, se ve muy fácil") más grande y con los círculos más juntos (0,7 de la separación de siempre)
    // (usuario) los círculos muy cerca pero sin tocarse: separación = 2 radios + 6 px
    return make([[{ x: 26, y: -84 }, { x: -24, y: -6 }, { x: 24, y: 6 }, { x: -26, y: 84 }]], Math.max(gap * 0.7, 2 * r + 6));
  }
  if (shape === 'curveR' || shape === 'curveL') {
    // (cambio 915, usuario) EFECTO: FLECHA CURVA, como irá el efecto: el palo se abre hacia afuera, ')' (curveR, tu personaje a la derecha) o
    // '(' (curveL, a la izquierda), con la cabeza (Λ) en la punta, girada siguiendo la curva. Dos deslizamientos, como la flecha de FUERZA
    const sg = shape === 'curveR' ? 1 : -1;
    const B = 28;
    const tip = { x: 0, y: -52 };
    // (usuario: "la ')' quedó chueca") curva PAREJA de la cola (y 87, un círculo más) a la punta, sin el tramo recto de antes
    const L = 139;
    const shaft = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      return { x: sg * B * Math.sin(Math.PI * t), y: 87 - L * t };
    });
    shaft[10] = tip;
    // la cabeza sigue en parte la dirección de la punta (del todo quedaría casi paralela al palo)
    const a = Math.atan2(-sg * B * Math.PI, L) * 0.6;
    const rot = (p: Pt) => ({ x: tip.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: tip.y + p.x * Math.sin(a) + p.y * Math.cos(a) });
    return make([shaft, [rot({ x: -42, y: 40 }), tip, rot({ x: 42, y: 40 })]]);
  }
  if (shape === 'circle') {
    // (cambio 904, usuario) del tamaño del escudo de RESISTENCIA si se pasa ringPx; tantos círculos como entren a la separación de siempre
    const R = ringPx ? ringPx / K : 56;
    const n = Math.max(10, Math.round((2 * Math.PI * R * K) / gap));
    return make([Array.from({ length: n + 1 }, (_, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      return { x: Math.cos(a) * R, y: Math.sin(a) * R };
    })]);
  }
  const a = 42;
  // (cambio 902, usuario) X con un círculo SIEMPRE en el centro (es vértice de los dos trazos; se cruza dos veces)
  const o = { x: 0, y: 0 };
  return make([[{ x: -a, y: -a }, o, { x: a, y: a }], [{ x: a, y: -a }, o, { x: -a, y: a }]]);
}

/** ms entre un círculo y el siguiente: 165 con 3 círculos; con más, más rápido para que la figura se forme en ~0,6 s */
const stepMs = (n: number) => (n <= 3 ? 165 : 600 / n);
/** lo que tarda cada círculo en bajar a su lugar */
const DROP_MS = 260;
/** desde cuánto más arriba baja (px de pantalla sin zoom) */
const DROP_FROM = 150;
const formedAt = (n: number) => (n - 1) * stepMs(n) + DROP_MS;
/** cuándo empieza la mano: con la figura ya formada */
export const handStartMs = (l: ShapeLayout) => formedAt(l.dots.length) + 150;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
/** baja y se pasa un poquito (rebote) */
const easeOutBack = (k: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};
const mixWhite = (c: number, k: number) => {
  const ch = (sh: number) => Math.round(((c >> sh) & 255) + (255 - ((c >> sh) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export interface ShapeState {
  /** ms desde que salió la figura */
  t: number;
  /** ms desde que se completó (esta figura es la elegida) */
  done?: number;
  /** ms desde que se completó OTRA figura (esta se apaga) */
  other?: number;
  /** ms desde que falló el gesto */
  fail?: number;
  /** dibujar la mira al completar */
  aim?: boolean;
  /** (cambio 901) ms desde que el dedo borró el círculo `j` (undefined = sigue) */
  eatenAgo?: (j: number) => number | undefined;
  /** (usuario) soltó sin completar: los círculos vuelven en su sitio, con el color de la pasiva los acertados y en ROJO los que no (cambio 919); `sloppy` = garabato, todos rojos */
  result?: { ago: number; sloppy: boolean };
}
const RESULT_MISS = 0xff4d5e;
/** lo que tarda en desaparecer un círculo que tocó el dedo */
const EAT_MS = 170;

export function drawGestureShape(g: Phaser.GameObjects.Graphics, cx: number, cy: number, zoom: number, l: ShapeLayout, color: number, st: ShapeState) {
  const n = l.dots.length;
  const z = 1 / zoom;
  if (st.result) {
    const pop = easeOutBack(clamp01(st.result.ago / 220));
    l.dots.forEach((d, i) => {
      // (cambio 919, usuario) los acertados vuelven como eran (color de la pasiva) y los fallados IGUALES pero en ROJO, sin la X
      const hit = !st.result!.sloppy && st.eatenAgo?.(i) !== undefined;
      const col = hit ? color : RESULT_MISS;
      const p = { x: cx + d.x * z, y: cy + d.y * z };
      const r = l.r * (0.6 + 0.4 * pop) * z;
      g.fillStyle(col, 0.22).fillCircle(p.x, p.y, r + 7 * z); // halo
      g.fillStyle(col, 0.92).fillCircle(p.x, p.y, r);
      g.lineStyle(4 * z, mixWhite(col, 0.45), 1).strokeCircle(p.x, p.y, r);
      g.fillStyle(0xffffff, 0.35).fillCircle(p.x - r * 0.3, p.y - r * 0.32, r * 0.32); // brillo
    });
    return;
  }
  const fk = st.fail !== undefined ? easeOut(clamp01(st.fail / 450)) : 0;
  const dk = st.done !== undefined ? clamp01(st.done / 260) : 0;
  const ok = st.other !== undefined ? clamp01(st.other / 250) : 0;
  const mul = (1 - fk * 0.75) * (1 - ok * 0.85);
  if (mul <= 0.01) return;
  const step = stepMs(n);
  const rim = mixWhite(color, 0.45);
  const glow = dk > 0 ? 0.3 + 0.15 * Math.sin((st.done ?? 0) / 90) : 0;
  l.dots.forEach((d, i) => {
    const k = clamp01((st.t - i * step) / DROP_MS);
    if (k <= 0) return;
    // (cambio 901) borrado por el dedo: se agranda un poco y se apaga (al fallar, vuelven a verse para separarse)
    const ago = st.fail === undefined ? st.eatenAgo?.(i) : undefined;
    const ek = ago === undefined ? 0 : clamp01(ago / EAT_MS);
    if (ek >= 1) return;
    // baja desde arriba hasta su lugar; al fallar, se aleja del centro de la figura
    const len = Math.hypot(d.x, d.y) || 1;
    const push = 22 * fk;
    const drop = (1 - easeOutBack(k)) * DROP_FROM;
    const p = { x: cx + (d.x + (d.x / len) * push) * z, y: cy + (d.y + (d.y / len) * push - drop) * z };
    // pulso al llegar
    const land = clamp01((st.t - i * step - DROP_MS * 0.7) / 200);
    const s = 1 + 0.28 * Math.sin(Math.PI * land) + 0.12 * dk + 0.6 * ek;
    const r = l.r * s * z;
    const a = Math.min(1, k * 2.5) * mul * (1 - ek);
    g.fillStyle(color, (0.22 + glow) * a).fillCircle(p.x, p.y, r + (7 + 8 * dk) * z); // halo
    g.fillStyle(color, 0.92 * a).fillCircle(p.x, p.y, r);
    g.lineStyle(4 * z, dk > 0 ? 0xffffff : rim, a).strokeCircle(p.x, p.y, r);
    g.fillStyle(0xffffff, 0.35 * a).fillCircle(p.x - r * 0.3, p.y - r * 0.32, r * 0.32); // brillo
  });
  // la mira, al completar
  if (st.aim && dk > 0) {
    const R = 24 * (1.4 - 0.4 * dk) * z;
    const a = dk * mul;
    g.lineStyle(4 * z, 0xffffff, a).strokeCircle(cx, cy, R);
    g.fillStyle(0xffffff, a).fillCircle(cx, cy, 3.5 * z);
    const t0 = R * 0.55;
    const t1 = R * 1.45;
    g.lineStyle(4 * z, 0xffffff, a);
    g.lineBetween(cx - t1, cy, cx - t0, cy).lineBetween(cx + t0, cy, cx + t1, cy).lineBetween(cx, cy - t1, cx, cy - t0).lineBetween(cx, cy + t0, cx, cy + t1);
  }
}

/** (16-12-2026, usuario: "que la animación cuando aparecen las figuras esté buena") lo que dura el destello de entrada de una figura */
const BURST_MS = 380;
/**
 * Debajo de los círculos: al salir la figura, un DESTELLO (aro del color de la pasiva que se abre desde su centro, con un brillo blanco) y,
 * ya formada, su CAMINO tenue (las líneas que unen los círculos, en el orden del trazo) para que se lea qué figura es y cómo se recorre.
 * `t` = ms desde que sale esta figura; `mul` 0..1 la apaga (elegida otra, fallo, completada).
 */
export function drawGestureGuide(g: Phaser.GameObjects.Graphics, cx: number, cy: number, zoom: number, l: ShapeLayout, color: number, t: number, mul = 1) {
  if (t < 0 || mul <= 0.01) return;
  const z = 1 / zoom;
  const reach = l.dots.reduce((m, d) => Math.max(m, Math.hypot(d.x, d.y)), 0) + l.r;
  const bk = clamp01(t / BURST_MS);
  if (bk < 1) {
    const e = easeOut(bk);
    const R = (14 + (reach + 26 - 14) * e) * z;
    const a = (1 - bk) * mul;
    g.fillStyle(0xffffff, 0.35 * a * (1 - e)).fillCircle(cx, cy, R * 0.55);
    g.lineStyle(10 * z, color, 0.35 * a).strokeCircle(cx, cy, R);
    g.lineStyle(3.5 * z, mixWhite(color, 0.6), a).strokeCircle(cx, cy, R);
  }
  const pk = clamp01((t - formedAt(l.dots.length) * 0.55) / 320) * mul;
  if (pk <= 0) return;
  for (const s of l.strokes) {
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      g.lineStyle(14 * z, color, 0.12 * pk).lineBetween(cx + a.x * z, cy + a.y * z, cx + b.x * z, cy + b.y * z);
      g.lineStyle(4 * z, mixWhite(color, 0.55), 0.38 * pk).lineBetween(cx + a.x * z, cy + a.y * z, cx + b.x * z, cy + b.y * z);
    }
  }
}

/** px por segundo de la mano (sin zoom) y pausa entre vueltas */
const HAND_SPEED = 260;
const HAND_GAP_MS = 420;

/** Dónde va la mano `t` ms después de handStartMs (en vueltas que se repiten). null = entre vueltas (oculta). */
export function handAt(l: ShapeLayout, cx: number, cy: number, zoom: number, t: number): Pt | null {
  const segs: [Pt, Pt][] = l.strokes.flatMap((s) => s.slice(1).map((b, i) => [s[i], b] as [Pt, Pt]));
  const total = segs.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
  const lap = (total / HAND_SPEED) * 1000;
  const u = t % (lap + HAND_GAP_MS);
  if (u > lap || !segs.length) return null;
  let left = (u / 1000) * HAND_SPEED;
  for (const [a, b] of segs) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (left > len) {
      left -= len;
      continue;
    }
    const f = len ? left / len : 0;
    return { x: cx + (a.x + (b.x - a.x) * f) / zoom, y: cy + (a.y + (b.y - a.y) * f) / zoom };
  }
  const [, end] = segs[segs.length - 1];
  return { x: cx + end.x / zoom, y: cy + end.y / zoom };
}
