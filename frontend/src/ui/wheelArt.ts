import Phaser from 'phaser';
import { FONT } from './theme';
import { bakeGraphics } from './bakeGraphics';
import type { WheelTier } from '../domain/wheelState';
import { WHEEL, type WheelSlot } from '../domain/wheelConfig';
import { drawCashIcon } from '../scenes/BattlePassScene';

/**
 * Arte de las ruletas (dibujado por código, sin imágenes): colores por sector, iconos de premio
 * y la cara de la ruleta (grande en la pantalla de giro, pequeña en el menú).
 */
export const NAVY = 0x0b1733;
export const GOLD = 0xffc42e;

export const WHEEL_FRAME = { key: 'ruleta-frame', size: 900, disc: 336, outer: 450 };
export const WHEEL_FRAME_KEYS: Record<WheelTier, string> = {
  normal: WHEEL_FRAME.key,
  gold: 'ruleta-frame-gold',
  epic: 'ruleta-frame-epic',
  // (16-12-2026) LEGENDARIA: por ahora el marco épico teñido (LEGENDARY_FRAME_TINT) hasta tener ruleta-frame-legendary.webp
  legendary: 'ruleta-frame-epic',
};
/** tinte del marco de la ruleta LEGENDARIA mientras usa el marco épico */
export const LEGENDARY_FRAME_TINT = 0xffa040;

export function queueWheelFrames(scene: Phaser.Scene) {
  for (const key of new Set(Object.values(WHEEL_FRAME_KEYS))) {
    if (!scene.textures.exists(key)) scene.load.image(key, `assets/${key}.webp`);
  }
}

/** Ángulo (rad) por sector y del centro del sector i con la ruleta sin girar (0 = arriba). */
export const SECTOR = (Math.PI * 2) / WHEEL.slots.length;
export const sectorCenter = (i: number) => -Math.PI / 2 + i * SECTOR;

export const isSpecial = (s: WheelSlot) => s.rarity === 'special' || s.rarity === 'epic';

// ---------------------------------------------------------------- iconos (centrados en 0,0)

export function drawCoinIcon(g: Phaser.GameObjects.Graphics, r: number, x = 0, y = 0) {
  g.fillStyle(0x0a1638, 1).fillCircle(x, y, r + 2.5);
  g.fillStyle(0xd99400, 1).fillCircle(x, y + 1.5, r);
  g.fillStyle(GOLD, 1).fillCircle(x, y, r);
  g.lineStyle(Math.max(1.5, r * 0.14), 0xfff1b8, 0.9).strokeCircle(x, y, r * 0.68);
  const k = r / 14;
  g.fillStyle(0xd99400, 1).fillPoints(
    [{ x: x - 6 * k, y: y + 4 * k }, { x: x - 7 * k, y: y - 4 * k }, { x: x - 3 * k, y }, { x, y: y - 6 * k }, { x: x + 3 * k, y }, { x: x + 7 * k, y: y - 4 * k }, { x: x + 6 * k, y: y + 4 * k }],
    true,
  );
  g.fillStyle(0xffffff, 0.55).fillEllipse(x - r * 0.35, y - r * 0.42, r * 0.7, r * 0.32);
}

// (17-11-2026) moneda: imagen moneda-1.webp
/** Moneda como imagen (textura 'coin-1') del mismo tamaño visual que drawCoinIcon (diámetro 2*(r+2.5)); si falta la textura, la dibuja. */
export function coinIcon(scene: Phaser.Scene, x: number, y: number, r: number): Phaser.GameObjects.Image | Phaser.GameObjects.Graphics {
  if (scene.textures.exists('coin-1')) return scene.add.image(x, y, 'coin-1').setDisplaySize(2 * (r + 2.5), 2 * (r + 2.5));
  const g = scene.add.graphics({ x, y });
  drawCoinIcon(g, r);
  return g;
}

/** (21-11-2026) Moneda 2V2 (textura 'coin-2v2', morada) del mismo tamaño que coinIcon; sin textura, la dibuja morada. */
export function coin2v2Image(scene: Phaser.Scene, x: number, y: number, r: number): Phaser.GameObjects.Image | Phaser.GameObjects.Graphics {
  if (scene.textures.exists('coin-2v2')) return scene.add.image(x, y, 'coin-2v2').setDisplaySize(2 * (r + 2.5), 2 * (r + 2.5));
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x1d0a3d, 1).fillCircle(0, 0, r + 2).fillStyle(0x6b2fe0, 1).fillCircle(0, 0, r).fillStyle(0xa77bff, 1).fillCircle(-r * 0.12, -r * 0.16, r * 0.62).fillStyle(0x6b2fe0, 1).fillCircle(0, 0, r * 0.5);
  return g;
}
function starPts(x: number, y: number, r: number, inner = 0.48, n = 5, rot = -Math.PI / 2) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? r * inner : r;
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  return pts;
}

export function drawXpIcon(g: Phaser.GameObjects.Graphics, r: number, x = 0, y = 0) {
  g.fillStyle(0x0a1638, 1).fillPoints(starPts(x, y, r + 3.5, 0.52), true);
  g.fillStyle(0x1aa0ff, 1).fillPoints(starPts(x, y + 1.5, r, 0.5), true);
  g.fillStyle(0x7fe3ff, 1).fillPoints(starPts(x, y, r, 0.5), true);
  g.fillStyle(0xffffff, 0.6).fillPoints(starPts(x - r * 0.12, y - r * 0.15, r * 0.4, 0.5), true);
}

/** Cofre (premio épico). */
/** (17-11-2026) texturas del COFRE por nivel (0 normal · 1 oro · 2 épico): assets/cofre-normal|oro|epico.webp (las carga BootScene) */
export const CHEST_TEX = ['chest-0', 'chest-1', 'chest-2'] as const;

/**
 * (17-11-2026, usuario) COFRE en IMAGEN del nivel `level` (0 normal, 1 oro, 2 épico) centrado en (x, y) con `size` px de lado (la imagen
 * es cuadrada con el cofre ocupándola casi entera). Sin textura, el cofre dibujado de siempre (radio ~size/2.6).
 */
export function chestImage(scene: Phaser.Scene, x: number, y: number, size: number, level = 0): Phaser.GameObjects.Image | Phaser.GameObjects.Graphics {
  const key = CHEST_TEX[Math.max(0, Math.min(2, level))];
  if (scene.textures.exists(key)) return scene.add.image(x, y, key).setDisplaySize(size, size);
  const g = scene.add.graphics({ x, y });
  drawChestIcon(g, size / 2.6);
  return g;
}

export function drawChestIcon(g: Phaser.GameObjects.Graphics, r: number, x = 0, y = 0) {
  const w = r * 2;
  const h = r * 1.5;
  g.fillStyle(0x0a1638, 1).fillRoundedRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, r * 0.3);
  g.fillStyle(0x9a4a12, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, r * 0.25);
  g.fillStyle(0xc96a1e, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h * 0.42, { tl: r * 0.25, tr: r * 0.25, bl: 0, br: 0 });
  g.fillStyle(GOLD, 1).fillRect(x - w / 2, y - h * 0.08, w, h * 0.14);
  g.fillStyle(GOLD, 1).fillRect(x - r * 0.16, y - h / 2, r * 0.32, h);
  g.fillStyle(0xfff1b8, 1).fillRoundedRect(x - r * 0.22, y - h * 0.12, r * 0.44, r * 0.42, 3);
  g.fillStyle(0x0a1638, 1).fillCircle(x, y + r * 0.05, r * 0.07);
}

/** Regalo misterioso (premio especial cosmético). */
export function drawGiftIcon(g: Phaser.GameObjects.Graphics, r: number, x = 0, y = 0) {
  const w = r * 1.9;
  const h = r * 1.55;
  const top = y - h / 2 + r * 0.25;
  g.fillStyle(0x0a1638, 1).fillRoundedRect(x - w / 2 - 3, top - 3, w + 6, h + 6, r * 0.22);
  g.fillStyle(0xff4fa0, 1).fillRoundedRect(x - w / 2, top, w, h, r * 0.18);
  g.fillStyle(0xff8fcf, 1).fillRect(x - w / 2, top, w, h * 0.3);
  g.fillStyle(GOLD, 1).fillRect(x - r * 0.17, top, r * 0.34, h);
  g.fillStyle(GOLD, 1).fillRect(x - w / 2, top + h * 0.22, w, r * 0.22);
  // lazo
  g.fillStyle(0x0a1638, 1).fillEllipse(x - r * 0.42, top - r * 0.12, r * 0.86, r * 0.6).fillEllipse(x + r * 0.42, top - r * 0.12, r * 0.86, r * 0.6);
  g.fillStyle(GOLD, 1).fillEllipse(x - r * 0.42, top - r * 0.12, r * 0.7, r * 0.46).fillEllipse(x + r * 0.42, top - r * 0.12, r * 0.7, r * 0.46);
  g.fillStyle(0xfff1b8, 1).fillCircle(x, top - r * 0.05, r * 0.2);
}

export function drawSlotIcon(g: Phaser.GameObjects.Graphics, s: WheelSlot, r: number, x = 0, y = 0) {
  const k = s.prize.kind;
  if (k === 'coins' || k === 'coins2v2') drawCoinIcon(g, r, x, y);
  else if (k === 'xp') drawXpIcon(g, r * 1.12, x, y);
  else if (k === 'cash') drawCashIcon(g, (r / 22) * 0.95, x, y); // billetes: mismo dibujo que el contador del menú
  // (15-11-2026) el COFRE es del COFRE EVOLUTIVO; el premio ÉPICO pasa a una estrella dorada (para no confundirlos)
  else if (k === 'chest') drawChestIcon(g, r, x, y);
  else if (k === 'epic') drawEpicStarIcon(g, r, x, y);
  else drawGiftIcon(g, r, x, y);
}

/** Estrella dorada con borde (premio ÉPICO de la ruleta). */
export function drawEpicStarIcon(g: Phaser.GameObjects.Graphics, r: number, x = 0, y = 0) {
  const pts = (rr: number) => Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? rr * 0.46 : rr;
    return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q };
  });
  g.fillStyle(0x0a1638, 1).fillPoints(pts(r * 1.25), true);
  g.fillStyle(0xffb020, 1).fillPoints(pts(r * 1.05), true);
  g.fillStyle(0xffe680, 1).fillPoints(pts(r * 0.72), true);
  g.fillStyle(0xffffff, 0.8).fillCircle(x - r * 0.18, y - r * 0.22, r * 0.14);
}

// ---------------------------------------------------------------- cara de la ruleta

/**
 * Colores de fondo de los sectores (en orden, sentido horario desde arriba). Los 8 del diseño de la
 * ruleta (marco metálico azul + neón) y 2 tonos más de la misma gama para los 10 premios.
 * El color es solo de fondo: la rareza se sigue marcando con el icono y el brillo de los especiales.
 */
export const SECTOR_PALETTE = [
  0x167dcc, // azul eléctrico
  0x7040c8, // violeta intenso
  0x12b8c5, // turquesa
  0x244a9b, // azul oscuro
  0xb43ba5, // magenta
  0x087ead, // cian profundo
  0x5835a5, // púrpura
  0x238fd6, // azul brillante
  0x8e3cc0, // violeta medio (extra)
  0x1fa7b8, // turquesa profundo (extra)
];

const SECTOR_PALETTE_GOLD = [0xd9a100, 0x9c5a0b, 0xf0bf2a, 0x7e4a08, 0xe08a12, 0xb67a00, 0xf7cf55, 0x8f520b, 0xe8a91f, 0xc47f10];
const SECTOR_PALETTE_LEGENDARY = [0xe8401c, 0x8a1608, 0xff8a1e, 0x5e0c06, 0xffb62e, 0xb3260c, 0xf05a22, 0x6e1208, 0xffa01a, 0xc8340e];
const SECTOR_PALETTE_EPIC = [0x7a2ff0, 0x42188f, 0xb43ee0, 0x2a1266, 0xd24ad0, 0x5b25c4, 0x9440d0, 0x35177d, 0xa24cf0, 0x6a2fb8];

/**
 * Aspecto de cada NIVEL de la ruleta (normal / dorada / épica, 15-11-2026): colores de los sectores, de las divisiones y del
 * resplandor, y el filtro de color del marco (ver `ensureTierTexture`). Es solo cosmético: el nivel lo decide domain/dailyWheel.
 */
export const TIER_LOOK = {
  normal: { palette: SECTOR_PALETTE, line: [0x5fe6ff, 0x7ff0ff, 0x9ff4ff], glow: 0xffd23f, text: '#ffd23f', title: '' },
  gold: { palette: SECTOR_PALETTE_GOLD, line: [0xffe27a, 0xfff0a0, 0xfff8d0], glow: 0xffc42e, text: '#ffd23f', title: '¡RULETA DORADA!' },
  epic: { palette: SECTOR_PALETTE_EPIC, line: [0xc68bff, 0xe0b0ff, 0xf3dcff], glow: 0xb878ff, text: '#d9a8ff', title: '¡RULETA ÉPICA!' },
  legendary: { palette: SECTOR_PALETTE_LEGENDARY, line: [0xffb03a, 0xffd27a, 0xfff0c8], glow: 0xff7a1e, text: '#ffa040', title: '¡RULETA LEGENDARIA!' },
} as const;

const mix = (a: number, b: number, t: number) => {
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, t * 100);
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
};

/**
 * Dibuja los 10 sectores en `g` (centrados en 0,0, radio r) con la ruleta sin girar: fondo de color con
 * degradado radial sutil, brillo interior y divisiones luminosas. Sin huecos ni zonas transparentes.
 * `detail`: divisiones con halo (grande) o simplificado (miniatura).
 */
export function drawWheelFace(g: Phaser.GameObjects.Graphics, r: number, detail = true, tier: WheelTier = 'normal') {
  const look = TIER_LOOK[tier];
  const palette = look.palette;
  // base continua: ningún hueco entre sectores
  g.fillStyle(tier === 'gold' ? 0x4a2c04 : tier === 'epic' ? 0x1c0b45 : tier === 'legendary' ? 0x3a0a04 : 0x0b1f4a, 1).fillCircle(0, 0, r);
  WHEEL.slots.forEach((_, i) => {
    const col = palette[i % palette.length];
    const a0 = sectorCenter(i) - SECTOR / 2 - 0.004;
    const a1 = a0 + SECTOR + 0.008;
    // degradado radial: más oscuro al centro, más claro hacia el borde
    const steps = detail ? 7 : 3;
    for (let k = steps; k >= 1; k--) {
      const t = k / steps;
      g.fillStyle(mix(mix(col, 0x061230, 0.3), mix(col, 0xffffff, 0.08), t), 1).slice(0, 0, r * t, a0, a1, false).fillPath();
    }
    // brillo interior (fino, junto al borde)
    if (detail) g.lineStyle(3, mix(col, 0xffffff, 0.45), 0.55).beginPath().arc(0, 0, r * 0.93, a0 + 0.03, a1 - 0.03).strokePath();
  });
  // divisiones luminosas
  WHEEL.slots.forEach((_, i) => {
    const a = sectorCenter(i) - SECTOR / 2;
    const x0 = Math.cos(a) * r * 0.16;
    const y0 = Math.sin(a) * r * 0.16;
    const x1 = Math.cos(a) * r;
    const y1 = Math.sin(a) * r;
    if (detail) {
      g.lineStyle(9, look.line[0], 0.22).lineBetween(x0, y0, x1, y1);
      g.lineStyle(4, look.line[1], 0.75).lineBetween(x0, y0, x1, y1);
      g.lineStyle(1.5, 0xffffff, 0.95).lineBetween(x0, y0, x1, y1);
    } else g.lineStyle(2, look.line[2], 0.9).lineBetween(x0, y0, x1, y1);
  });
}

// Radio de referencia para compartir las mismas texturas al cambiar el tamaño de pantalla.
const FACE_RADIUS = 286;
const FACE_SIZE = (FACE_RADIUS + 2) * 2;
const FACE_BOUNDS = { x0: -FACE_SIZE / 2, y0: -FACE_SIZE / 2, w: FACE_SIZE, h: FACE_SIZE };

/** Prepara los tres discos antes del primer giro. Durante la animación cada disco es una imagen. */
export function prepareWheelFaces(scene: Phaser.Scene) {
  for (const tier of Object.keys(WHEEL_FRAME_KEYS) as WheelTier[]) {
    const key = wheelFaceKey(tier);
    if (scene.textures.exists(key)) continue;
    bakeGraphics(scene, key, FACE_BOUNDS, 1, (g) => drawWheelFace(g, FACE_RADIUS, true, tier)).destroy();
  }
}

export function wheelFaceKey(tier: WheelTier) {
  return `wheel-disc-${tier}`;
}

export function addWheelFace(scene: Phaser.Scene, radius: number) {
  const size = (radius / FACE_RADIUS) * FACE_SIZE;
  return scene.add.image(0, 0, wheelFaceKey('normal')).setDisplaySize(size, size);
}

/** Contenido (icono + texto) de cada sector, orientado hacia fuera. Para la ruleta grande. */
/** (18-11-2026) texto de la cantidad de un sector (monedas / EXP / dinero) y su ancho máximo: la escena lo sube al evolucionar la ruleta */
export interface SectorAmountLabel {
  slot: (typeof WHEEL.slots)[number];
  label: Phaser.GameObjects.Text;
  maxW: number;
}

export function addSectorContent(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, r: number): SectorAmountLabel[] {
  const amounts: SectorAmountLabel[] = [];
  WHEEL.slots.forEach((s, i) => {
    const a = sectorCenter(i);
    const c = scene.add.container(0, 0).setRotation(a + Math.PI / 2);
    // texto por fuera (donde el sector es más ancho) e icono hacia el centro
    const special = s.prize.kind === 'cosmetic' || s.prize.kind === 'epic' || s.prize.kind === 'chest';
    const label = scene.add
      .text(0, -r * 0.8, s.label, {
        fontFamily: FONT,
        fontSize: `${Math.round(r * (special ? 0.075 : 0.105))}px`,
        color: special ? '#fff1b8' : '#ffffff',
        stroke: '#0a1638',
        strokeThickness: Math.max(4, Math.round(r * 0.022)),
      })
      .setOrigin(0.5);
    // ancho disponible: cuerda del sector a ese radio, con margen
    const maxW = 2 * r * 0.8 * Math.sin(SECTOR / 2) * 0.82;
    if (label.width > maxW) label.setScale(maxW / label.width);
    c.add(label);
    if (s.prize.kind === 'coins' || s.prize.kind === 'coins2v2' || s.prize.kind === 'xp' || s.prize.kind === 'cash') amounts.push({ slot: s, label, maxW });
    if (s.prize.kind === 'coins2v2') {
      c.add(scene.add.text(0, -r * 0.7, '2V2', { fontFamily: FONT, fontSize: `${Math.round(r * 0.055)}px`, color: '#e6d2ff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5));
    }
    if (s.prize.kind === 'cash') {
      c.add(scene.add.text(0, -r * 0.7, 'DINERO', { fontFamily: FONT, fontSize: `px`, color: '#b8ffc8', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5));
    }
    if (s.prize.kind === 'xp') {
      c.add(scene.add.text(0, -r * 0.7, 'EXP', { fontFamily: FONT, fontSize: `${Math.round(r * 0.055)}px`, color: '#cfe9ff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5));
    }
    // (17-11-2026) moneda: imagen moneda-1.webp en el sector de MONEDAS; el resto, dibujado
    const cashKey = s.prize.kind === 'cash' ? (s.prize.amount > 1 ? 'cash-pack' : 'cash-1') : null;
    if (s.prize.kind === 'coins' && scene.textures.exists('coin-1')) c.add(coinIcon(scene, 0, -r * 0.52, r * 0.105));
    else if (s.prize.kind === 'coins2v2') c.add(coin2v2Image(scene, 0, -r * 0.52, r * 0.105));
    // (17-11-2026) DINERO: billete (1) o fardo chico (más de 1)
    else if (cashKey && scene.textures.exists(cashKey)) c.add(scene.add.image(0, -r * 0.52, cashKey).setDisplaySize(r * 0.27, r * 0.27));
    // (17-11-2026, usuario) COFRE: la imagen del cofre normal (assets/cofre-normal.webp)
    else if (s.prize.kind === 'chest' && scene.textures.exists(CHEST_TEX[0])) c.add(chestImage(scene, 0, -r * 0.52, r * 0.3, 0));
    // (04-12-2026, usuario) REGALO: la imagen del PREMIO DIARIO (assets/regalo.webp) en vez del dibujo antiguo
    else if (s.prize.kind === 'cosmetic' && scene.textures.exists('daily-gift-art')) c.add(scene.add.image(0, -r * 0.52, 'daily-gift-art').setDisplaySize(r * 0.3, r * 0.3));
    else {
      const g = scene.add.graphics();
      drawSlotIcon(g, s, r * 0.105, 0, -r * 0.52);
      c.add(g);
    }
    parent.add(c);
  });
  return amounts;
}
