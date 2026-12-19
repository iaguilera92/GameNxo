import type Phaser from 'phaser';
import { rosterPortrait } from '../characters/passPortrait';

/**
 * (24-11-2026, usuario) COLOR de la ficha de cada personaje: [tono 0-360, × saturación, × brillo]. NXO = la roja de la imagen. ISA = el fucsia de
 * su raqueta; FLO = el verde azulado de su raqueta (el usuario no lo definió: se toma de su ropa y raqueta).
 */
const CARD_HUE: Record<string, [number, number, number]> = {
  mai: [335, 0.85, 1.15], // rosado
  jun: [25, 1, 1.2], // naranja
  mat: [130, 0.95, 0.95], // verde
  zac: [50, 1, 1.35], // amarillo
  net: [275, 0.95, 1.1], // morado
  isa: [315, 1, 1.05], // fucsia (su raqueta)
  rin: [195, 0.95, 1.3], // celeste
  flo: [20, 1.15, 1.25], // (cambio 872, usuario) NARANJA FUERTE (antes verde azulado de su raqueta); más rojizo y saturado que el de JUN
};

/**
 * (24-11-2026, usuario) La ficha (perfil-pj, roja = NXO) del COLOR de cada personaje: se cambia el tono de lo rojo (marco, caja del nombre,
 * franjas y raqueta del fondo) y se deja igual lo azul. Se hace una vez por personaje (textura `ob-card-<id>`).
 */
export function characterCardTexture(scene: Phaser.Scene, id: string): string {
  const hue = CARD_HUE[id];
  if (hue === undefined || !scene.textures.exists('ob-card')) return 'ob-card';
  const key = `ob-card-${id}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get('ob-card').getSourceImage() as HTMLImageElement;
  const tex = scene.textures.createCanvas(key, src.width, src.height);
  if (!tex) return 'ob-card';
  const ctx = tex.getContext();
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, src.width, src.height);
  const d = img.data;
  const [th, ts, tv] = hue;
  let dh = th - 355; // giro de tono desde el rojo de la ficha
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
    if (dl < 0.02) continue;
    let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4;
    h *= 60;
    if (h < 0) h += 360;
    const sat = dl / mx;
    const dist = Math.min(Math.abs(h - 355), 360 - Math.abs(h - 355));
    // peso suave: hacia el naranja se corta pronto (el borde dorado no cambia); hacia el morado, degradado
    const wh = h < 180 ? (h <= 12 ? 1 : h >= 22 ? 0 : 1 - (h - 12) / 10) : dist <= 30 ? 1 : dist >= 70 ? 0 : 1 - (dist - 30) / 40;
    const wsat = sat <= 0.12 ? 0 : sat >= 0.3 ? 1 : (sat - 0.12) / 0.18;
    const w = wh * wsat;
    if (w <= 0) continue;
    // se GIRA el tono (conserva los degradados); saturación y brillo según el color
    const nh = (((h + dh * w) % 360) + 360) % 360;
    const ns = Math.min(1, sat * (1 + (ts - 1) * w));
    const nv = Math.min(1, mx * (1 + (tv - 1) * w));
    const c = nv * ns, x = c * (1 - Math.abs(((nh / 60) % 2) - 1)), m = nv - c;
    const [rr, gg, bb] = nh < 60 ? [c, x, 0] : nh < 120 ? [x, c, 0] : nh < 180 ? [0, c, x] : nh < 240 ? [0, x, c] : nh < 300 ? [x, 0, c] : [c, 0, x];
    d[i] = (rr + m) * 255;
    d[i + 1] = (gg + m) * 255;
    d[i + 2] = (bb + m) * 255;
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
  return key;
}

/**
 * (24-11-2026, usuario) CARA de un personaje para la ficha: centro de la cabeza (x) y arriba del pelo (y) en px de su retrato, y el alto
 * de la cabeza a los hombros. Sin datos: el centro y el tercio de arriba de la caja visible.
 */
export function characterCardFace(scene: Phaser.Scene, id: string): { key: string; w: number; h: number; cx: number; top: number; fh: number } | null {
  const FACE: Record<string, { cx: number; top: number; fh: number }> = { nxo: { cx: 450, top: 18, fh: 690 }, mai: { cx: 440, top: 10, fh: 690 } }; // (26-11-2026, usuario) Mai un poco mas pequena (fh 600 -> 690)
  const key = id === 'nxo' ? 'portrait-nxo' : id === 'mai' ? 'portrait-mai' : rosterPortrait(id)?.key;
  if (!key || !scene.textures.exists(key)) return null;
  const src = scene.textures.get(key).getSourceImage() as { width: number; height: number };
  const p = rosterPortrait(id);
  // (25-11-2026, usuario) Mat: la cara un poco más a la derecha para que se vea la oreja (la raqueta puede cortarse)
  // (25-11-2026, usuario) Jun: también a la derecha (se ve la oreja) y un poco más pequeño (FH: más alto de cara = dibujo más chico)
  // (18-12-2026, usuario) Flo: la cabeza queda a la izquierda del centro de su caja (la raqueta está a la derecha): se corría el pelo del lado izquierdo
  const SHIFT: Record<string, number> = { mat: 0.1, isa: 0.16, jun: 0.1, net: 0.12, zac: 0.09, flo: 0.12 };
  const FH: Record<string, number> = { jun: 1.15, isa: 1.15, mat: 1.15, flo: 1.05 }; // (26-11-2026, usuario) Mat también un poco más pequeño
  const f = FACE[id] ?? (p ? { cx: (p.box.x0 + p.box.x1) / 2 - (p.box.x1 - p.box.x0) * (SHIFT[id] ?? 0), top: p.box.y0, fh: (p.box.y1 - p.box.y0) * 0.42 * (FH[id] ?? 1) } : { cx: src.width / 2, top: 0, fh: src.height * 0.42 });
  return { key, w: src.width, h: src.height, ...f };
}

/** Textura del rostro con el desvanecido lateral incorporado, para usar dentro de contenedores. */
export function addFadedCharacterCardFace(scene: Phaser.Scene, id: string, x: number, y: number, width: number, height: number) {
  const face = characterCardFace(scene, id);
  if (!face) return undefined;

  const w = Math.ceil(width * 2);
  const h = Math.ceil(height * 2);
  const key = `ob-face-${id}-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, w, h);
    if (!texture) return undefined;
    const ctx = texture.getContext();
    const src = scene.textures.get(face.key).getSourceImage() as HTMLImageElement;
    const scale = h * 0.98 / face.fh;
    ctx.drawImage(src, w / 2 - face.cx * scale, -face.top * scale, face.w * scale, face.h * scale);

    const fade = ctx.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(id === 'mai' || id === 'isa' ? 0.8 : 0.68, '#fff');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    texture.refresh();
  }

  return scene.add.image(x, y, key).setOrigin(0, 0).setDisplaySize(width, height);
}
