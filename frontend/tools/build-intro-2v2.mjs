// INTROS de la pantalla VS (19-11-2026): recorta la hoja de cada personaje (8 cuadros en 2 filas de 4, fondo croma) en una tira WebP
// con celdas iguales para Phaser.
//   node tools/build-intro-2v2.mjs            (todos los que tengan hoja, de las dos intros)
// Dos tipos de INTRO (19-11-2026, usuario):
//   INTRO 1 = pj-<id>-intro-2v2.png (caminando hacia la cámara en contraluz) → assets/characters/intro-2v2/<id>.webp + src/ui/intro-2v2.json
//   INTRO 2 = pj-<id>-intro-2.png   (primer plano mirando a la cámara con la raqueta y su aura) → assets/characters/intro-2/<id>.webp + src/ui/intro-2.json
// Entrada en public/personajes/<Personaje>/. Una misma ventana de recorte para los 8 cuadros (no saltan).
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/**
 * (19-11-2026) Personajes: TODOS los que tengan su hoja en `public/personajes/<Carpeta>/` (un personaje nuevo solo necesita dejar ahí su hoja y
 * correr la herramienta). `GESTURE` = hacia qué lado de SU hoja de la intro 1 hace el gesto (NXO levanta el puño a la derecha de la imagen): en
 * la VS se voltea para que mire al compañero. Sin dato = gesto al centro (no se voltea), como Mai con su muñequera.
 */
const GESTURE = { nxo: 'right', mat: 'right', jun: 'right', zac: 'right', gus: 'right' };
const KINDS = [
  { suffix: 'intro-2v2', out: 'intro-2v2', json: 'intro-2v2.json', gesture: true },
  { suffix: 'intro-2', out: 'intro-2', json: 'intro-2.json', gesture: false },
];
const charsOf = (suffix) => {
  const re = new RegExp('^pj-([a-z0-9]+)-' + suffix.replace(/-/g, '\\-') + '\\.png$');
  return readdirSync(join(ROOT, 'public', 'personajes'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(join(ROOT, 'public', 'personajes', d.name))
        .map((f) => re.exec(f))
        .filter(Boolean)
        .map((m) => ({ id: m[1], dir: d.name })),
    );
};
// Ventana de los ojos en las casillas de Nxo y poses cerrada, intermedia y abierta.
const NXO_EYES = { x: 102, y: 252, w: 212, h: 130, frames: [1, 2, 3, 3, 3] };
const NXO_PUPILS = [
  { center: 72, glintX: 64, glintY: 96 },
  { center: 143, glintX: 136, glintY: 97 },
];
const NXO_GLINT_ALPHA = [0, 0, 0.14, 0.62, 0.96];
const ROWS = 2;
const COLS = 4;
/** alto máximo del personaje en la tira (px): en la VS se ve a ~40 % del alto de la pantalla */
const MAX_H = 440;
const PAD = 3;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

function shadePupil(out, stripWidth, frameX, pupil, intensity) {
  const charcoal = [66, 61, 66];
  for (let y = 89; y <= 125; y++) for (let x = pupil.center - 22; x <= pupil.center + 22; x++) {
    const offset = (y * stripWidth + frameX + x) * 4;
    const dark = 1 - clamp01((Math.max(out[offset], out[offset + 1], out[offset + 2]) - 24) / 25);
    const edge = Math.hypot((x - pupil.center) / 22, (y - 101) / 25);
    const inside = dark * clamp01((1 - edge) / 0.25);
    if (inside === 0) continue;

    const shade = inside * clamp01((y - 94) / 24);
    const dy = y - pupil.glintY;
    const dx = x - pupil.glintX + dy * 0.28;
    const distance = Math.hypot(dx / 4.1, dy / 5.8);
    const core = clamp01((1.1 - distance) / 0.25);
    const halo = 0.16 * clamp01((1.65 - distance) / 0.8);
    const glint = inside * intensity * (core + halo * (1 - core));
    for (let channel = 0; channel < 3; channel++) {
      const original = out[offset + channel];
      const shaded = original + shade * (charcoal[channel] - original);
      out[offset + channel] = Math.round(shaded + glint * (255 - shaded));
    }
  }
}

for (const KIND of KINDS) {
  const meta = {};
  for (const ch of charsOf(KIND.suffix)) {
    const src = join(ROOT, 'public', 'personajes', ch.dir, `pj-${ch.id}-${KIND.suffix}.png`);
    if (!existsSync(src)) continue;
    const im = decode(src);
    const cw = Math.floor(im.w / COLS);
    const chh = Math.floor(im.h / ROWS);
    // Mat usa magenta en ambas intros. La intro 2 de Flo lo usa para conservar su raqueta y las franjas de su camiseta.
    const magentaKey = ch.id === 'mat' || (KIND.suffix === 'intro-2' && ch.id === 'flo');
    const px = Buffer.alloc(im.w * im.h * 4);
    for (let i = 0; i < im.w * im.h; i++) {
      const r = im.px[i * 4];
      const g = im.px[i * 4 + 1];
      const b = im.px[i * 4 + 2];
      const m = Math.max(r, b);
      const key = magentaKey ? Math.min(r, b) - g : g - m;
      let a = 255;
      if (key > 100) a = 0;
      else if (key > 30) a = Math.round(255 * (1 - (key - 30) / 70));
      const magentaSpill = magentaKey ? Math.max(0, key - 30) : 0;
      px[i * 4] = r - magentaSpill;
      // Evita el halo verde conservando el borde suave de las hojas anteriores.
      px[i * 4 + 1] = !magentaKey && key > 0 ? Math.min(g, Math.round((r + b) / 2 + (m - (r + b) / 2) * 0.6)) : g;
      px[i * 4 + 2] = b - magentaSpill;
      px[i * 4 + 3] = a;
    }
    // Ventana común de los cuadros, relativa a la casilla.
    let x0 = cw, y0 = chh, x1 = -1, y1 = -1;
    for (let f = 0; f < ROWS * COLS; f++) {
      const ox = (f % COLS) * cw;
      const oy = Math.floor(f / COLS) * chh;
      for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
        if (px[((oy + y) * im.w + ox + x) * 4 + 3] < 30) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    // (03-12-2026, usuario) la intro 2 nueva de NXO (señala con la raqueta) es como la de Mai: ya no se recortan sus ojos (NXO_EYES)
    const crop = /** @type {typeof NXO_EYES | undefined} */ (undefined);
    const frames = crop?.frames ?? Array.from({ length: ROWS * COLS }, (_, i) => i);
    const bw = crop?.w ?? x1 - x0 + 1;
    const bh = crop?.h ?? y1 - y0 + 1;
    const k = Math.min(1, MAX_H / bh);
    const cellW = Math.ceil(bw * k) + PAD * 2;
    const cellH = Math.ceil(bh * k) + PAD * 2;
    const W = cellW * frames.length;
    const H = cellH;
    const out = Buffer.alloc(W * H * 4);
    for (const [index, f] of frames.entries()) {
      const sx = (f % COLS) * cw + (crop?.x ?? x0);
      const sy = Math.floor(f / COLS) * chh + (crop?.y ?? y0);
      const dw = Math.round(bw * k);
      const dh = Math.round(bh * k);
      for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
        const a0x = sx + x / k, a0y = sy + y / k, a1x = a0x + 1 / k, a1y = a0y + 1 / k;
        let R = 0, G = 0, B = 0, A = 0, n = 0;
        for (let yy = Math.floor(a0y); yy < Math.ceil(a1y); yy++) for (let xx = Math.floor(a0x); xx < Math.ceil(a1x); xx++) {
          const i = (yy * im.w + xx) * 4;
          const a = px[i + 3];
          R += px[i] * a;
          G += px[i + 1] * a;
          B += px[i + 2] * a;
          A += a;
          n++;
        }
        if (!n || !A) continue;
        const o = ((PAD + y) * W + index * cellW + PAD + x) * 4;
        out[o] = Math.round(R / A);
        out[o + 1] = Math.round(G / A);
        out[o + 2] = Math.round(B / A);
        out[o + 3] = Math.round(A / n);
      }
      if (crop && index >= 2) {
        for (const pupil of NXO_PUPILS) shadePupil(out, W, index * cellW, pupil, NXO_GLINT_ALPHA[index]);
      }
    }
    const file = join(ROOT, 'public', 'assets', 'characters', KIND.out, `${ch.id}.webp`);
    mkdirSync(dirname(file), { recursive: true });
    saveWebp(file, W, H, out);
    meta[ch.id] = {
      file: `assets/characters/${KIND.out}/${ch.id}.webp`,
      cell: { w: cellW, h: cellH },
      frames: frames.length,
      feetPad: PAD,
      ...(KIND.gesture && GESTURE[ch.id] ? { gesture: GESTURE[ch.id] } : {}),
    };
    console.log(`${KIND.suffix} ${ch.id}: ${W}x${H} (celda ${cellW}x${cellH})`);
  }
  writeFileSync(join(ROOT, 'src', 'ui', KIND.json), JSON.stringify(meta, null, 2) + '\n');
  console.log(`listo: src/ui/${KIND.json}`);
}
