import Phaser from 'phaser';

/** Olas cercanas de la playa. La imagen tiene tres cuadros horizontales, uno por fila. */
/** Ondas sutiles sobre el mar. No usamos una franja de imagen: la espuma debe mezclarse con el fondo. */
export function startAmbientWaves(scene: Phaser.Scene, ambiente: string, img: { left: number; top: number; s: number }) {
  if (ambiente !== 'ambiente-3') return;
  const g = scene.add.graphics().setDepth(-19.25).setAlpha(0.7);
  let t = 0;
  const draw = () => {
    g.clear();
    // Zona del mar, bastante por encima de la arena y sin invadir la cancha.
    const yBase = img.top + 350 * img.s;
    const width = 980 * img.s;
    const left = img.left + 10 * img.s;
    for (let row = 0; row < 4; row++) {
      const y = yBase + row * 24 * img.s;
      g.lineStyle(Math.max(1, 2.2 * img.s), row % 2 ? 0xd9fbf6 : 0x8eece4, 0.32 + row * 0.04);
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = left + (width * i) / 40;
        const yy = y + Math.sin(i * 0.7 + t * (0.9 + row * 0.12)) * 3.5 * img.s;
        if (i === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.strokePath();
    }
  };
  draw();
  scene.events.on(Phaser.Scenes.Events.UPDATE, () => { if (g.active) { t += 0.055; draw(); } });
}
