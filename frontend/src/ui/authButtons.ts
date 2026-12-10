import Phaser from 'phaser';
import { FONT } from './theme';
import { uiSound } from '../fx/uiSound';
import { PROVIDER_NAME, type AuthProvider } from '../domain/account';

/**
 * (27-11-2026, usuario) Botones de INICIAR SESIÓN / VINCULAR CUENTA: FACEBOOK, GOOGLE y uno partido en dos (APPLE | GOOGLE PLAY). Los usan
 * la pantalla INICIAR SESIÓN (scenes/LoginScene.ts) y el diálogo VINCULAR CUENTA de AJUSTES. Iconos dibujados por código (sin imágenes).
 * Devuelven un contenedor centrado en (cx, cy); `onTap(proveedor)` al tocar.
 */
const NAVY = 0x0a1638;

function tapZone(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, w: number, h: number, onTap: () => void) {
  const z = scene.add.zone(x, 0, w, h).setInteractive({ useHandCursor: true });
  z.on('pointerdown', () => scene.tweens.add({ targets: c, scale: 0.97, duration: 70, yoyo: true }));
  z.on('pointerup', () => {
    uiSound(scene, 'tap');
    onTap();
  });
  c.add(z);
}

/** FACEBOOK o GOOGLE: píldora del color de la marca, icono a la izquierda y el nombre centrado. */
export function providerButton(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number, provider: 'facebook' | 'google', onTap: (p: AuthProvider) => void) {
  const fb = provider === 'facebook';
  const c = scene.add.container(cx, cy);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, h / 2);
  g.fillStyle(fb ? 0x1877f2 : 0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  g.lineStyle(3, NAVY, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  if (fb) facebookIcon(g, -w / 2 + 52, 0);
  else googleIcon(g, -w / 2 + 52, 0);
  c.add(g);
  c.add(scene.add.text(18, 0, fb ? 'FACEBOOK' : 'GOOGLE', { fontFamily: FONT, fontSize: '30px', color: fb ? '#ffffff' : '#3c4043' }).setOrigin(0.5).setLetterSpacing(2));
  tapZone(scene, c, 0, w, h, () => onTap(provider));
  return c;
}

/** Un solo botón partido en dos: APPLE (negro) a la izquierda y GOOGLE PLAY (verde oscuro) a la derecha. */
export function splitAppleplayButton(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number, onTap: (p: AuthProvider) => void) {
  const r = h / 2;
  const c = scene.add.container(cx, cy);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, r);
  g.fillStyle(0x111111, 1).fillRoundedRect(-w / 2, -h / 2, w / 2, h, { tl: r, bl: r, tr: 0, br: 0 });
  g.fillStyle(0x0f5132, 1).fillRoundedRect(0, -h / 2, w / 2, h, { tl: 0, bl: 0, tr: r, br: r });
  g.lineStyle(3, NAVY, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  g.fillStyle(0xffffff, 1).fillCircle(-w / 2 + 46, 0, 28).fillCircle(38, 0, 24); // más espacio para que la manzana quede completa
  appleIcon(g, -w / 2 + 46, 0);
  playIcon(g, 38, 0);
  c.add(g);
  c.add(scene.add.text(-w / 4 + 28, 0, 'APPLE', { fontFamily: FONT, fontSize: '26px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(1));
  const pt = scene.add.text(w / 4 + 28, 0, 'GOOGLE PLAY', { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
  if (pt.width > w / 2 - 100) pt.setScale((w / 2 - 100) / pt.width);
  c.add(pt);
  tapZone(scene, c, -w / 4, w / 2, h, () => onTap('apple'));
  tapZone(scene, c, w / 4, w / 2, h, () => onTap('playgames'));
  return c;
}

/** Los tres botones apilados (FACEBOOK, GOOGLE, APPLE | GOOGLE PLAY) desde `top`; devuelve el borde de abajo. */
/** `out` (cambio 813): si se pasa, recibe los 3 botones (FACEBOOK, GOOGLE, APPLE | GOOGLE PLAY), p. ej. para verlos apagados */
export function authButtons(scene: Phaser.Scene, parent: Phaser.GameObjects.Container | null, cx: number, top: number, w: number, onTap: (p: AuthProvider) => void, h = 84, gap = 22, out?: Phaser.GameObjects.Container[]) {
  const list = [
    providerButton(scene, cx, top + h / 2, w, h, 'facebook', onTap),
    providerButton(scene, cx, top + h * 1.5 + gap, w, h, 'google', onTap),
    splitAppleplayButton(scene, cx, top + h * 2.5 + gap * 2, w, h, onTap),
  ];
  if (parent) parent.add(list);
  out?.push(...list);
  return top + h * 3 + gap * 2;
}

// ---------------------------------------------------------------- iconos
/** (10-12-2026, usuario, cambio 807) ícono de la plataforma (chapa blanca de 22 de radio), para mostrarla fuera de los botones */
export function providerIcon(g: Phaser.GameObjects.Graphics, provider: AuthProvider, x: number, y: number) {
  if (provider === 'facebook') return facebookIcon(g, x, y);
  g.fillStyle(0xffffff, 1).fillCircle(x, y, 22);
  if (provider === 'google') googleIcon(g, x, y);
  else if (provider === 'apple') appleIcon(g, x, y);
  else playIcon(g, x, y);
}

function facebookIcon(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(0xffffff, 1).fillCircle(x, y, 22);
  g.fillStyle(0x1877f2, 1).fillRoundedRect(x - 3, y - 12, 8, 34, 2);
  g.fillRoundedRect(x - 3, y - 14, 16, 7, 3);
  g.fillRect(x - 9, y - 2, 20, 6);
}

function googleIcon(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  // (cambio 820, usuario) "G" de Google como el logo oficial: anillo grueso en 4 colores, abertura arriba a la derecha y
  // barra azul horizontal hasta el borde. Ángulos en grados, 0 = derecha, sentido del reloj (y hacia abajo).
  const R = 21; // radio exterior
  const r = 12.5; // radio interior
  const seg = (col: number, a0: number, a1: number) => {
    const d = Phaser.Math.DegToRad;
    g.fillStyle(col, 1).beginPath();
    g.arc(x, y, R, d(a0), d(a1), false);
    g.arc(x, y, r, d(a1), d(a0), true);
    g.closePath().fillPath();
  };
  seg(0x4285f4, 0, 42); // azul: lado derecho, bajo la barra
  seg(0x34a853, 42, 148); // verde: abajo
  seg(0xfbbc05, 148, 212); // amarillo: izquierda
  seg(0xea4335, 212, 318); // rojo: arriba (deja la abertura arriba a la derecha)
  g.fillStyle(0x4285f4, 1).fillRect(x - 0.5, y - 4.2, R + 0.5, 8.4); // barra azul desde el centro hasta el borde
}

// Logo de Apple (sobre chapa blanca): ruta vectorial del logotipo (manzana con mordisco a la derecha + hoja), viewBox 24 × 24.
const APPLE_PATH =
  'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';

/** Convierte la ruta SVG (M m c C s S l L h H v V z) en polígonos (curvas aplanadas). */
function svgToPolys(d: string): { x: number; y: number }[][] {
  const polys: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  let x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0;
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, u = 1 - t;
      cur.push({
        x: u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        y: u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      });
    }
    lcx = x2; lcy = y2; x = x3; y = y3;
  };
  const re = /([MmCcSsLlHhVvZz])([^MmCcSsLlHhVvZz]*)/g;
  for (let m = re.exec(d); m; m = re.exec(d)) {
    const cmd = m[1];
    const n = (m[2].match(/-?(?:\d*\.\d+|\d+)/g) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    const ox = () => (rel ? x : 0), oy = () => (rel ? y : 0);
    switch (cmd.toUpperCase()) {
      case 'M':
        for (let i = 0; i < n.length; i += 2) {
          const nx = n[i] + ox(), ny = n[i + 1] + oy();
          if (i === 0) { if (cur.length) polys.push(cur); cur = []; sx = nx; sy = ny; }
          x = nx; y = ny; cur.push({ x, y });
        }
        lcx = x; lcy = y;
        break;
      case 'C':
        for (let i = 0; i + 5 < n.length; i += 6) { const bx = ox(), by = oy(); cubic(n[i] + bx, n[i + 1] + by, n[i + 2] + bx, n[i + 3] + by, n[i + 4] + bx, n[i + 5] + by); }
        break;
      case 'S':
        for (let i = 0; i + 3 < n.length; i += 4) { const bx = ox(), by = oy(); cubic(2 * x - lcx, 2 * y - lcy, n[i] + bx, n[i + 1] + by, n[i + 2] + bx, n[i + 3] + by); }
        break;
      case 'L':
        for (let i = 0; i + 1 < n.length; i += 2) { const bx = ox(), by = oy(); x = n[i] + bx; y = n[i + 1] + by; cur.push({ x, y }); }
        break;
      case 'H': for (const v of n) { x = v + ox(); cur.push({ x, y }); } break;
      case 'V': for (const v of n) { y = v + oy(); cur.push({ x, y }); } break;
      case 'Z': x = sx; y = sy; break;
    }
  }
  if (cur.length) polys.push(cur);
  return polys;
}

const APPLE_POLYS = svgToPolys(APPLE_PATH);

function appleIcon(g: Phaser.GameObjects.Graphics, x: number, y: number, size = 28) {
  const all = APPLE_POLYS.flat();
  const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x));
  const y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
  const s = size / Math.max(x1 - x0, y1 - y0); // proporcional: la dimensión mayor mide `size`
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; // centrada por su caja
  g.fillStyle(0x111111, 1);
  for (const poly of APPLE_POLYS) g.fillPoints(poly.map((p) => new Phaser.Geom.Point(x + (p.x - mx) * s, y + (p.y - my) * s)), true);
}
// Logo de Google Play (sobre chapa blanca): triángulo hacia la derecha en sus cuatro colores.
function playIcon(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  const s = 0.8;
  const p = (px: number, py: number) => ({ x: x + (px - 4) * s, y: y + py * s });
  const tri = (col: number, a: [number, number], b: [number, number], c: [number, number]) => {
    const A = p(...a), B = p(...b), C = p(...c);
    g.fillStyle(col, 1).fillTriangle(A.x, A.y, B.x, B.y, C.x, C.y);
  };
  const T: [number, number] = [-10, -18], Bt: [number, number] = [-10, 18], R: [number, number] = [18, 0];
  const O: [number, number] = [1, 0], U: [number, number] = [4, -9], V: [number, number] = [4, 9];
  tri(0x00a0ff, T, Bt, O); // azul
  tri(0x00e676, T, U, O); // verde
  tri(0xff3a44, Bt, V, O); // rojo
  tri(0xffd400, U, R, O); // amarillo
  tri(0xffd400, V, R, O);
}

/**
 * (10-12-2026, usuario, cambio 807 / 825) card "CUENTA REGISTRADA CON <PLATAFORMA>" (¿CÓMO TE LLAMAS? y VINCULAR CUENTA): Google en blanco
 * (como su botón oficial), las demás oscuras con el color de la marca; check verde a la derecha (`check`, para animarlo aparte).
 */
export function providerCard(scene: Phaser.Scene, cx: number, cy: number, w: number, p: AuthProvider, top = 'CUENTA REGISTRADA CON') {
  const color = p === 'facebook' ? 0x1877f2 : p === 'google' ? 0x4285f4 : p === 'apple' ? 0x2b2b2b : 0x01875f;
  const h = 96;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 6, w, h, 22);
  const light = p === 'google';
  if (light) {
    g.fillStyle(0xffffff, 1).fillRoundedRect(x, y, w, h, 22);
    g.fillStyle(0xdadce0, 1).fillRect(x + 96, y + 14, 2, h - 28); // separador del logo
    g.lineStyle(3, 0xdadce0, 1).strokeRoundedRect(x, y, w, h, 22);
  } else {
    g.fillStyle(0x060f2a, 0.92).fillRoundedRect(x, y, w, h, 22);
    g.fillStyle(color, 1).fillRoundedRect(x, y, 96, h, { tl: 22, bl: 22, tr: 0, br: 0 });
    g.lineStyle(3, color, 1).strokeRoundedRect(x, y, w, h, 22);
  }
  providerIcon(g, p, x + 48, cy);
  const check = scene.add.container(x + w - 46, cy);
  const cg = scene.add.graphics();
  cg.fillStyle(0x3ddc84, 1).fillCircle(0, 0, 20);
  cg.lineStyle(5, 0x06240f, 1).beginPath().moveTo(-9, 1).lineTo(-2, 8).lineTo(10, -7).strokePath();
  check.add(cg);
  const tx = x + 120;
  const t1 = scene.add.text(tx, cy - 18, top, { fontFamily: FONT, fontSize: '18px', color: light ? '#5f6368' : '#8ea8da' }).setOrigin(0, 0.5).setLetterSpacing(1);
  const t2 = scene.add.text(tx, cy + 16, PROVIDER_NAME[p].toUpperCase(), light
    ? { fontFamily: FONT, fontSize: '32px', color: '#202124' }
    : { fontFamily: FONT, fontSize: '32px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5);
  const card = scene.add.container(0, 0, [g, check, t1, t2]);
  return { card, check };
}
