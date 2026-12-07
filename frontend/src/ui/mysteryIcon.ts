import Phaser from 'phaser';
import { FONT } from './theme';

/**
 * (05-12-2026, usuario) Icono del PREMIO OCULTO (Pase de temporada y nivel 5 de MAESTRÍA): orbe morado con aro dorado,
 * brillo, rayos suaves y un "?" dorado; dos destellos parpadean encima. El orbe es una textura de canvas que se dibuja
 * una sola vez (TEX); el "?" es texto de Phaser para usar la fuente del juego cuando ya cargó.
 */
const TEX = 'mystery-orb';
const S = 160;

function orbTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(TEX)) return TEX;
  const tex = scene.textures.createCanvas(TEX, S, S);
  if (!tex) return TEX;
  const ctx = tex.getContext();
  const c = S / 2;
  // sombra y borde oscuro
  ctx.fillStyle = 'rgba(4, 6, 24, 0.55)';
  ctx.beginPath(); ctx.arc(c, c + 4, 76, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a0b2a';
  ctx.beginPath(); ctx.arc(c, c, 76, 0, Math.PI * 2); ctx.fill();
  // aro dorado
  const ring = ctx.createLinearGradient(0, 8, 0, S - 8);
  ring.addColorStop(0, '#fff4b0');
  ring.addColorStop(0.45, '#ffc42e');
  ring.addColorStop(1, '#a85c00');
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(c, c, 71, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a1478';
  ctx.beginPath(); ctx.arc(c, c, 62, 0, Math.PI * 2); ctx.fill();
  // orbe morado
  const orb = ctx.createRadialGradient(c - 16, c - 22, 6, c, c, 60);
  orb.addColorStop(0, '#e2b8ff');
  orb.addColorStop(0.35, '#a35cff');
  orb.addColorStop(0.75, '#5a22c8');
  orb.addColorStop(1, '#2a0d6e');
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(c, c, 59, 0, Math.PI * 2); ctx.fill();
  // rayos suaves dentro del orbe
  ctx.save();
  ctx.beginPath(); ctx.arc(c, c, 59, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255, 236, 170, 0.13)';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a - 0.13) * 80, c + Math.sin(a - 0.13) * 80);
    ctx.lineTo(c + Math.cos(a + 0.13) * 80, c + Math.sin(a + 0.13) * 80);
    ctx.closePath(); ctx.fill();
  }
  // brillo de abajo y reflejo de arriba
  const low = ctx.createLinearGradient(0, c + 20, 0, c + 60);
  low.addColorStop(0, 'rgba(255, 120, 230, 0)');
  low.addColorStop(1, 'rgba(255, 140, 235, 0.35)');
  ctx.fillStyle = low;
  ctx.fillRect(0, c + 20, S, 40);
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath(); ctx.ellipse(c - 20, c - 34, 22, 10, -0.45, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath(); ctx.arc(c - 32, c - 26, 4, 0, Math.PI * 2); ctx.fill();
  // línea clara en el borde del aro
  ctx.strokeStyle = 'rgba(255, 250, 220, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(c, c, 70, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
  tex.refresh();
  return TEX;
}

/** Icono del PREMIO OCULTO de `size` px de ancho centrado en (x, y). `animate` = destellos y latido suave. */
export function mysteryIcon(scene: Phaser.Scene, x: number, y: number, size: number, animate = true): Phaser.GameObjects.Container {
  const k = size / S;
  const box = scene.add.container(x, y);
  const orb = scene.add.image(0, 0, orbTexture(scene)).setScale(k);
  const q = scene.add.text(0, 2 * k, '?', {
    fontFamily: FONT, fontSize: `${Math.round(104 * k)}px`, color: '#ffd84a',
    stroke: '#2a0b5e', strokeThickness: Math.max(3, Math.round(12 * k)),
  }).setOrigin(0.5).setShadow(0, Math.round(5 * k), '#1a0640', 0, true, true);
  const grad = q.context.createLinearGradient(0, 0, 0, q.height);
  grad.addColorStop(0.15, '#fff6c0');
  grad.addColorStop(0.55, '#ffd23f');
  grad.addColorStop(0.95, '#ff9a1a');
  q.setFill(grad);
  box.add([orb, q]);
  if (animate) {
    const stars = [{ x: 50, y: -44, d: 0 }, { x: -54, y: 30, d: 700 }, { x: 38, y: 50, d: 1300 }].map((p) => {
      const st = scene.add.star(p.x * k, p.y * k, 4, 3 * k, 12 * k, 0xffffff).setScale(0);
      scene.tweens.add({ targets: st, scale: { from: 0, to: 1 }, angle: 90, duration: 520, yoyo: true, delay: p.d, repeat: -1, repeatDelay: 1100, ease: 'Sine.easeInOut' });
      return st;
    });
    box.add(stars);
    scene.tweens.add({ targets: q, scale: { from: 1, to: 1.08 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return box;
}
