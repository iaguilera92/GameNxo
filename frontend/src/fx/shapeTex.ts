import Phaser from 'phaser';

/**
 * (02-12-2026, rendimiento) FORMAS CACHEADAS: disco, estrella y aro blancos dibujados UNA vez en un canvas y usados como imágenes teñidas.
 * Sustituyen a los add.circle / add.star / círculos con borde de las partículas que salen en cada golpe o mientras vuela la pelota con poder:
 * las formas de Phaser se teselan al crearse y cambian de tubería de dibujo; una imagen va en el mismo lote que el resto.
 *
 * Ojo al animar: la imagen ya viene con su escala base (radio / R), así que los tweens de `scale` deben ser relativos (o.scale * k).
 */
const R = 32;

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return key;
  draw(t.getContext());
  t.refresh();
  return key;
}

function discKey(scene: Phaser.Scene) {
  return canvasTex(scene, 'fx-shp-disc', 2 * R + 2, 2 * R + 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(R + 1, R + 1, R, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Estrella de `points` puntas (proporción radio interior / exterior redondeada a 0,05). */
function starKey(scene: Phaser.Scene, points: number, ratio: number) {
  const q = Phaser.Math.Clamp(Math.round(ratio * 20), 2, 18);
  return canvasTex(scene, `fx-shp-star${points}-${q}`, 2 * R + 2, 2 * R + 2, (ctx) => {
    const inner = (R * q) / 20;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    // misma orientación que Phaser.GameObjects.Star (primera punta hacia arriba)
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 ? inner : R;
      const x = R + 1 + Math.cos(a) * r;
      const y = R + 1 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  });
}

/** Aro: trazo centrado en el radio R; `ratio` = grosor / radio (redondeado a 0,1). */
function ringKey(scene: Phaser.Scene, ratio: number) {
  const q = Phaser.Math.Clamp(Math.round(ratio * 10), 1, 10);
  const lw = (R * q) / 10;
  const half = Math.ceil(R + lw / 2) + 1;
  return canvasTex(scene, `fx-shp-ring${q}`, 2 * half, 2 * half, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(half, half, R, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Crea de antemano las formas más usadas (llamar al crear la escena del partido). */
export function ensureShapeTex(scene: Phaser.Scene) {
  discKey(scene);
  starKey(scene, 4, 0.35);
  for (const r of [0.3, 0.4, 0.5, 0.6]) ringKey(scene, r);
}

/** Círculo relleno (como add.circle(x, y, r, col, a)). */
export function shapeDisc(scene: Phaser.Scene, x: number, y: number, r: number, col: number, a = 1) {
  return scene.add.image(x, y, discKey(scene)).setScale(Math.max(0.01, r / R)).setTint(col).setAlpha(a);
}

/** Estrella rellena (como add.star(x, y, points, inner, outer, col, a)). */
export function shapeStar(scene: Phaser.Scene, x: number, y: number, points: number, inner: number, outer: number, col: number, a = 1) {
  return scene.add.image(x, y, starKey(scene, points, inner / Math.max(0.01, outer))).setScale(Math.max(0.01, outer / R)).setTint(col).setAlpha(a);
}

/** Aro (como add.circle(x, y, r, 0, 0).setStrokeStyle(lw, col, a)). `ry` opcional: elipse (radio vertical). */
export function shapeRing(scene: Phaser.Scene, x: number, y: number, r: number, lw: number, col: number, a = 1, ry = r) {
  return scene.add.image(x, y, ringKey(scene, lw / Math.max(0.01, r))).setScale(Math.max(0.01, r / R), Math.max(0.01, ry / R)).setTint(col).setAlpha(a);
}
