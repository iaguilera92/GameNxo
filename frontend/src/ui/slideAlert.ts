import Phaser from 'phaser';
import { FONT } from './theme';

/**
 * (03-12-2026, usuario) ALERTA que entra desde abajo de la pantalla, se queda 2 s y vuelve a bajar (p. ej. "No tienes dinero
 * suficiente" sin cerrar el diálogo). Píldora roja con icono "!". Una sola a la vez por escena.
 */
export function slideAlert(scene: Phaser.Scene, msg: string, depth = 9500) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const prev = scene.data?.get('slideAlert') as Phaser.GameObjects.Container | undefined;
  prev?.destroy();
  const t = scene.add.text(0, 0, msg, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#5a0a12', strokeThickness: 4 }).setOrigin(0, 0.5);
  const icoR = 17;
  const pad = 18;
  const pw = Math.min(W - 32, pad + icoR * 2 + 12 + t.width + pad + 6);
  const ph = 60;
  const c = scene.add.container(W / 2, H + ph).setDepth(depth);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2 + 3, -ph / 2 + 5, pw, ph, ph / 2);
  g.fillStyle(0xd8293a, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
  g.fillStyle(0xff6b78, 0.45).fillRoundedRect(-pw / 2 + 6, -ph / 2 + 4, pw - 12, ph * 0.38, { tl: ph / 2 - 6, tr: ph / 2 - 6, bl: 6, br: 6 });
  g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
  const ix = -pw / 2 + pad + icoR;
  g.fillStyle(0xffffff, 1).fillCircle(ix, 0, icoR);
  const ex = scene.add.text(ix, 1, '!', { fontFamily: FONT, fontSize: '26px', color: '#d8293a' }).setOrigin(0.5);
  t.setX(ix + icoR + 12);
  c.add([g, ex, t]);
  scene.data?.set('slideAlert', c);
  const yIn = H - 70 - ph / 2;
  scene.tweens.add({ targets: c, y: yIn, duration: 260, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, x: { from: W / 2 - 8, to: W / 2 }, duration: 60, yoyo: true, repeat: 3, delay: 260 });
  scene.tweens.add({ targets: c, y: H + ph, duration: 240, delay: 260 + 2000, ease: 'Sine.easeIn', onComplete: () => c.destroy() });
  return c;
}
