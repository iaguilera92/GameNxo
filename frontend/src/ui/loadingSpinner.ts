import Phaser from 'phaser';
import { C, FONT } from './theme';
import { bakedImage } from './bakeGfx';

/**
 * (18-12-2026, usuario: "el cargando está feo, los 3 puntos no me gustan") indicador de CARGANDO de la interfaz: un aro con una estela amarilla
 * (el amarillo de ui/theme) que gira y, en el centro, una pelota de tenis que rueda y late; debajo el texto y, si se pide, una barra con el avance
 * real. El aro y la pelota se pintan UNA vez en texturas (ui/bakeGfx.ts) y solo giran como imágenes: no cuesta nada mientras sigue la carga.
 * `fail(texto)` lo deja quieto, en rojo, con el aviso (nunca un cargando eterno). Lo usan el aviso CARGANDO de PERSONALIZAR y las demostraciones
 * EN ACCIÓN (PowerDialog, también en la Tienda).
 */
export interface LoadingSpinner extends Phaser.GameObjects.Container {
  /** avance 0..1 de la barra (solo con `bar`); undefined = oculta */
  setProgress(p: number | undefined): void;
  setLabel(text: string): void;
  /** se dejó de esperar: aro quieto en rojo y el aviso */
  fail(text: string): void;
  /** vuelve a girar (reintento) */
  restart(label?: string): void;
}

export function addLoadingSpinner(scene: Phaser.Scene, x: number, y: number, label = 'CARGANDO', o: { size?: number; bar?: boolean; color?: number } = {}): LoadingSpinner {
  const size = o.size ?? 76;
  const col = o.color ?? C.yellow;
  const R = size / 2;
  const c = scene.add.container(x, y) as LoadingSpinner;
  // halo suave detrás
  const halo = scene.add.circle(0, 0, R + 10, col, 0.1);
  // aro: pista tenue y una estela que se apaga hacia atrás, con la cabeza blanca; horneado una vez por tamaño y color
  const ring = bakedImage(scene, `load-ring-${size}-${col.toString(16)}`, size + 14, size + 14, (g) => {
    g.lineStyle(7, C.outline, 0.55).strokeCircle(0, 0, R);
    g.lineStyle(5, 0xffffff, 0.1).strokeCircle(0, 0, R);
    const N = 16;
    const span = Math.PI * 1.2;
    for (let i = 0; i < N; i++) {
      const a0 = -Math.PI / 2 - span + (span * i) / N;
      const a1 = -Math.PI / 2 - span + (span * (i + 1.4)) / N;
      g.lineStyle(5 + (i / N) * 2, col, Math.pow((i + 1) / N, 1.6)).beginPath().arc(0, 0, R, a0, a1, false).strokePath();
    }
    g.fillStyle(0xffffff, 1).fillCircle(0, -R, 4.5);
  });
  // la pelota de tenis del centro (rueda: gira con sus costuras)
  const br = Math.round(R * 0.42);
  const ball = bakedImage(scene, `load-ball-${br}`, br * 2 + 6, br * 2 + 6, (g) => {
    g.fillStyle(C.outline, 1).fillCircle(0, 0, br + 2);
    g.fillStyle(0xcfe83a, 1).fillCircle(0, 0, br);
    g.fillStyle(0xffffff, 0.3).fillCircle(-br * 0.32, -br * 0.32, br * 0.42);
    g.lineStyle(Math.max(2, br * 0.14), 0xffffff, 0.95);
    g.beginPath().arc(-br * 1.15, 0, br * 0.95, -0.9, 0.9, false).strokePath();
    g.beginPath().arc(br * 1.15, 0, br * 0.95, Math.PI - 0.9, Math.PI + 0.9, false).strokePath();
  });
  const fs = Math.max(16, Math.round(size * 0.3));
  const txt = scene.add
    .text(0, R + 12 + fs * 0.6, label, { fontFamily: FONT, fontSize: `${fs}px`, color: '#ffffff', stroke: '#1a1033', strokeThickness: 5, align: 'center' })
    .setOrigin(0.5)
    .setLetterSpacing(2);
  c.add([halo, ring, ball, txt]);
  let barG: Phaser.GameObjects.Graphics | undefined;
  const BW = Math.max(150, size * 2.3);
  const barY = R + 22 + fs * 1.3;
  if (o.bar) {
    barG = scene.add.graphics({ y: barY });
    c.add(barG);
  }
  let shown = 0;
  let target: number | undefined;
  const drawBar = () => {
    if (!barG) return;
    barG.clear();
    if (target === undefined) return;
    shown += (target - shown) * 0.25; // avanza suave
    const k = Phaser.Math.Clamp(shown, 0, 1);
    barG.fillStyle(C.outline, 0.85).fillRoundedRect(-BW / 2, -6, BW, 12, 6);
    barG.lineStyle(2, 0xffffff, 0.18).strokeRoundedRect(-BW / 2, -6, BW, 12, 6);
    if (k > 0.02) {
      const w = Math.max(12, BW * k);
      barG.fillStyle(col, 1).fillRoundedRect(-BW / 2, -6, w, 12, 6);
      barG.fillStyle(0xffffff, 0.35).fillRoundedRect(-BW / 2 + 3, -4, w - 6, 3, 2);
    }
  };
  c.setProgress = (p) => {
    target = p === undefined ? undefined : Phaser.Math.Clamp(p, 0, 1);
    if (target !== undefined && target < shown) shown = target;
    drawBar();
  };
  c.setLabel = (t) => txt.setText(t);
  let spin: Phaser.Tweens.Tween | undefined;
  let roll: Phaser.Tweens.Tween | undefined;
  let beat: Phaser.Tweens.Tween | undefined;
  let glow: Phaser.Tweens.Tween | undefined;
  const stop = () => {
    for (const t of [spin, roll, beat, glow]) t?.remove();
    spin = roll = beat = glow = undefined;
  };
  const play = () => {
    stop();
    ring.clearTint();
    ball.setScale(ballScale);
    halo.setFillStyle(col, 0.1);
    spin = scene.tweens.add({ targets: ring, angle: '+=360', duration: 1000, repeat: -1, ease: 'Linear' });
    roll = scene.tweens.add({ targets: ball, angle: '+=360', duration: 2400, repeat: -1, ease: 'Linear' });
    beat = scene.tweens.add({ targets: ball, scale: { from: ballScale * 0.88, to: ballScale * 1.1 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    glow = scene.tweens.add({ targets: halo, alpha: { from: 0.5, to: 1 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  };
  const ballScale = ball.scale;
  c.fail = (t) => {
    stop();
    ball.setScale(ballScale).setAngle(0);
    ring.setTint(C.red);
    halo.setFillStyle(C.red, 0.12).setAlpha(1);
    txt.setText(t);
    target = undefined;
    barG?.clear();
  };
  c.restart = (t) => {
    if (t !== undefined) txt.setText(t);
    shown = 0;
    play();
  };
  const barTick = o.bar ? scene.time.addEvent({ delay: 50, loop: true, callback: drawBar }) : undefined;
  play();
  c.once(Phaser.GameObjects.Events.DESTROY, () => {
    stop();
    barTick?.remove(false);
  });
  return c;
}
