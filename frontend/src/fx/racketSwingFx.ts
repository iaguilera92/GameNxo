import Phaser from 'phaser';

type FxStage = Pick<Phaser.Scene, 'add' | 'tweens'>;

/** Barrido corto de aire alrededor de la raqueta al contactar la pelota. */
export function racketSwingFx(st: FxStage, x: number, y: number, scale: number, direction: 1 | -1, depth: number, strength = 1) {
  const k = Math.max(0.55, Math.min(1.35, scale)) * strength;
  const g = st.add.graphics({ x, y }).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
  const start = direction > 0 ? -1.22 : 1.22;
  const end = direction > 0 ? 0.42 : Math.PI - 0.42;

  g.lineStyle(Math.max(2, 4 * k), 0xfff3c2, 0.82);
  g.beginPath();
  g.arc(0, 0, 27 * k, start, end, false);
  g.strokePath();

  g.lineStyle(Math.max(1.5, 2.5 * k), 0xb8eaff, 0.72);
  g.beginPath();
  g.arc(0, 0, 39 * k, start + (direction > 0 ? -0.12 : 0.12), end + (direction > 0 ? -0.12 : 0.12), false);
  g.strokePath();

  st.tweens.add({
    targets: g,
    scaleX: 1.3,
    scaleY: 0.78,
    alpha: 0,
    duration: strength > 1 ? 210 : 150,
    ease: 'Cubic.easeOut',
    onComplete: () => g.destroy(),
  });
}
