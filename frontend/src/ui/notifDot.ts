/**
 * (15-12-2026, usuario) Aviso de "hay algo por cobrar": círculo rojo con borde blanco y un pulso que se abre y se apaga. Se pone en la esquina
 * de una tarjeta o botón; devuelve el contenedor (destruirlo con su padre o con `.destroy()`).
 */
import Phaser from 'phaser';

export function addNotifDot(scene: Phaser.Scene, x: number, y: number, radius = 11, depth?: number): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const pulse = scene.add.circle(0, 0, radius, 0xff3b30, 0.55);
  const dot = scene.add.circle(0, 0, radius, 0xff3b30, 1).setStrokeStyle(3, 0xffffff, 1);
  c.add([pulse, dot]);
  scene.tweens.add({ targets: pulse, scale: 2.1, alpha: 0, duration: 900, repeat: -1, ease: 'Cubic.easeOut' });
  if (depth !== undefined) c.setDepth(depth);
  return c;
}
