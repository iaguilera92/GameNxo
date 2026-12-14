import Phaser from 'phaser';
import { FONT } from './theme';

/** mano que indica dónde tocar (assets/ui/guide-click.webp; original en _temp/respaldo_oficial/ui/click.png) */
const HAND = { key: 'guide-click', file: 'assets/ui/guide-click.webp', tipX: 0.255, tipY: 0.185, width: 130 };
/** (cambio 895) la misma mano para quien la dibuje por su cuenta (p. ej. el recorrido del gesto del COMBO, fx/comboGestureFx.ts) */
export const GUIDE_HAND = HAND;
/** carga la mano si aún no está (sin esperar) */
export function loadGuideHand(scene: Phaser.Scene) {
  if (scene.textures.exists(HAND.key) || scene.load.isLoading()) return;
  scene.load.image(HAND.key, HAND.file);
  scene.load.start();
}

/** La mano tocando en (x, y), en su propio contenedor (p. ej. el primer partido: "toca el lado derecho"). Destruir el contenedor la quita. */
/** (10-12-2026) `taps` = 2: la mano toca DOS veces seguidas (p. ej. el COMBO de la pasiva) */
export function tapHint(scene: Phaser.Scene, x: number, y: number, depth: number, taps: 1 | 2 = 1) {
  const root = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0);
  if (scene.textures.exists(HAND.key)) tapHand(scene, root, x, y, taps);
  else {
    scene.load.image(HAND.key, HAND.file);
    scene.load.once('complete', () => tapHand(scene, root, x, y, taps));
    scene.load.start();
  }
  return root;
}

/** (25-11-2026, usuario) la mano DESLIZANDO de (x0, y) a (x1, y), una y otra vez (p. ej. "desliza para ver" la demostración). */
export function swipeHint(scene: Phaser.Scene, x0: number, x1: number, y: number, depth: number) {
  const root = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0);
  const start = () => {
    if (!root.active) return;
    const hand = scene.add.image(x0, y, HAND.key).setOrigin(HAND.tipX, HAND.tipY);
    hand.setScale(HAND.width / hand.width);
    const trail = scene.add.graphics();
    root.add([trail, hand]);
    const loop = () => {
      if (!hand.active) return;
      hand.setPosition(x0, y).setAlpha(0);
      trail.clear();
      scene.tweens.add({ targets: hand, alpha: 1, duration: 200, onComplete: () => {
        if (!hand.active) return;
        scene.tweens.add({
          targets: hand, x: x1, duration: 700, ease: 'Sine.easeInOut',
          onUpdate: () => trail.clear().lineStyle(4, 0xffd23f, 0.25).lineBetween(x0, y, hand.x, y),
          onComplete: () => scene.tweens.add({ targets: [hand, trail], alpha: 0, delay: 150, duration: 250, onComplete: () => { trail.setAlpha(1); scene.time.delayedCall(250, loop); } }),
        });
      } });
    };
    loop();
  };
  if (scene.textures.exists(HAND.key)) start();
  else {
    scene.load.image(HAND.key, HAND.file);
    scene.load.once('complete', start);
    scene.load.start();
  }
  return root;
}

/** Mano que recorre un triángulo para explicar un gesto de deslizamiento. */
export function triangleSwipeHint(scene: Phaser.Scene, x: number, y: number, size: number, depth: number) {
  const root = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0);
  const start = () => {
    if (!root.active) return;
    const pts = [{ x, y: y - size }, { x: x - size, y: y + size * 0.72 }, { x: x + size, y: y + size * 0.72 }, { x, y: y - size }];
    const hand = scene.add.image(pts[0].x, pts[0].y, HAND.key).setOrigin(HAND.tipX, HAND.tipY);
    hand.setScale(HAND.width / hand.width);
    const trail = scene.add.graphics();
    root.add([trail, hand]);
    const at = (t: number) => {
      const i = Math.min(2, Math.floor(t));
      const f = t - i;
      return { x: Phaser.Math.Linear(pts[i].x, pts[i + 1].x, f), y: Phaser.Math.Linear(pts[i].y, pts[i + 1].y, f) };
    };
    const loop = () => {
      if (!hand.active) return;
      const state = { t: 0 };
      hand.setPosition(pts[0].x, pts[0].y).setAlpha(1);
      scene.tweens.add({ targets: state, t: 3, duration: 1250, ease: 'Linear', onUpdate: () => {
        const q = at(state.t);
        hand.setPosition(q.x, q.y);
        trail.clear().lineStyle(5, 0xffd23f, 0.75).beginPath().moveTo(pts[0].x, pts[0].y);
        const end = Math.floor(state.t);
        for (let i = 1; i <= end; i++) trail.lineTo(pts[i].x, pts[i].y);
        trail.lineTo(q.x, q.y).strokePath();
      }, onComplete: () => scene.tweens.add({ targets: [hand, trail], alpha: 0, duration: 220, onComplete: () => scene.time.delayedCall(180, loop) }) });
    };
    loop();
  };
  if (scene.textures.exists(HAND.key)) start();
  else {
    scene.load.image(HAND.key, HAND.file);
    scene.load.once('complete', start);
    scene.load.start();
  }
  return root;
}

/** La mano, abajo a la derecha del control, apuntando a él, con un toque que se repite (baja, aprieta y suelta un anillo). */
function tapHand(scene: Phaser.Scene, root: Phaser.GameObjects.Container, x: number, y: number, taps: 1 | 2 = 1) {
  if (!root.active) return;
  const hand = scene.add.image(x, y, HAND.key).setOrigin(HAND.tipX, HAND.tipY);
  hand.setScale(HAND.width / hand.width);
  const s = hand.scale;
  const ring = scene.add.circle(x, y, 18).setStrokeStyle(5, 0xffd23f).setFillStyle(0xffffff, 0.25).setAlpha(0);
  root.add([ring, hand]);
  const tap = () => {
    if (!hand.active) return;
    hand.setPosition(x + 26, y + 26).setScale(s);
    scene.tweens.add({
      targets: hand, x, y, duration: 320, ease: 'Sine.easeOut',
      onComplete: () => {
        if (!hand.active) return;
        const press = () => {
          if (!hand.active) return;
          scene.tweens.add({ targets: hand, scale: s * 0.86, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
          ring.setScale(0.4).setAlpha(1);
          scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 520, ease: 'Quad.easeOut' });
        };
        press();
        if (taps === 2) scene.time.delayedCall(260, press); // el 2.º toque, enseguida
        scene.time.delayedCall(taps === 2 ? 1060 : 800, tap);
      },
    });
  };
  tap();
}

/** Mantiene visible y accesible solo el siguiente control del tutorial. */
export function guideFocus(scene: Phaser.Scene, target: { x: number; y: number; w: number; h: number }, message: string, opts: { textDy?: number; hand?: boolean; centerText?: boolean; textUp?: number; dim?: number; fadeMs?: number; sub?: string; big?: boolean; subSize?: number; textSize?: number; textColor?: string; handAt?: { x: number; y: number } } = {}) {
  const { width, height } = scene.scale;
  const left = Math.max(0, target.x - target.w / 2 - 6);
  const right = Math.min(width, target.x + target.w / 2 + 6);
  const top = Math.max(0, target.y - target.h / 2 - 6);
  const bottom = Math.min(height, target.y + target.h / 2 + 6);
  const root = scene.add.container(0, 0).setDepth(8100).setScrollFactor(0);
  // (26-11-2026, usuario) aparición suave (opcional)
  if (opts.fadeMs) {
    root.setAlpha(0);
    scene.tweens.add({ targets: root, alpha: 1, duration: opts.fadeMs, ease: 'Sine.easeOut' });
  }
  for (const [x, y, w, h] of [[0, 0, width, top], [0, bottom, width, height - bottom], [0, top, left, bottom - top], [right, top, width - right, bottom - top]]) {
    if (w > 0 && h > 0) root.add(scene.add.rectangle(x, y, w, h, 0x03091a, opts.dim ?? 0.72).setOrigin(0).setInteractive());
  }
  root.add(scene.add.graphics().lineStyle(4, 0xffd23f).strokeRoundedRect(left, top, right - left, bottom - top, 16));
  const textY = top > 95 ? top - 46 - (opts.textUp ?? 0) : bottom + 46 + (opts.textDy ?? 0);
  // el texto, centrado sobre el control que hay que tocar (sin salirse de la pantalla)
  // (03-12-2026, usuario) `big`: la palabra clave grande en AMARILLO (como los títulos de las guías del partido) y `sub` en blanco debajo
  const label = scene.add.text(target.x, textY, message, {
    fontFamily: FONT, fontSize: opts.big ? '62px' : `${opts.textSize ?? 32}px`, color: opts.big ? '#ffd23f' : opts.textColor ?? '#fff3bb', stroke: opts.big ? '#2a1600' : '#071332', strokeThickness: opts.big ? 10 : (opts.textSize ?? 32) > 32 ? 8 : 7, // (09-12-2026) textSize: el texto normal más grande
    align: 'center', wordWrap: { width: width - 40 },
  }).setOrigin(0.5);
  label.x = opts.centerText ? width / 2 : Math.max(20 + label.width / 2, Math.min(width - 20 - label.width / 2, target.x));
  root.add(label);
  // (27-11-2026, usuario) explicación corta bajo el título (p. ej. qué hace la ZONA); con el texto arriba del control, el título sube
  if (opts.sub) {
    const sub = scene.add.text(label.x, 0, opts.sub, {
      fontFamily: FONT, fontSize: `${opts.subSize ?? 24}px`, color: '#ffffff', stroke: '#071332', strokeThickness: 6, // (04-12-2026) subSize: más grande
      align: 'center', wordWrap: { width: width - 60 },
    }).setOrigin(0.5);
    if (top > 95) {
      sub.y = top - 20 - (opts.textUp ?? 0) - sub.height / 2; // (04-12-2026) textUp también sube título y explicación
      label.y = sub.y - sub.height / 2 - 6 - label.height / 2;
    } else sub.y = label.y + label.height / 2 + 6 + sub.height / 2;
    root.add(sub);
  }
  // la punta del dedo, sobre la esquina de abajo a la derecha del control (un poco adentro)
  // (cambio 984) `handAt`: la punta en ese punto (p. ej. el título ZONA de su tarjeta, no la fila de abajo)
  const hx = opts.handAt?.x ?? Math.min(width - 110, right - Math.min(40, (right - left) * 0.2));
  const hy = opts.handAt?.y ?? bottom - Math.min(26, (bottom - top) * 0.25);
  if (opts.hand === false) return root;
  if (scene.textures.exists(HAND.key)) tapHand(scene, root, hx, hy);
  else {
    scene.load.image(HAND.key, HAND.file);
    scene.load.once('complete', () => tapHand(scene, root, hx, hy));
    scene.load.start();
  }
  return root;
}
