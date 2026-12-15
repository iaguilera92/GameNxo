import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { arcadeButton } from './modeButtons';
import { addMeteorPreview } from '../fx/apocalipsisCine';
import type { DemoRect, PowerDemo } from './PowerDialog';
import { setDemoAmbiente } from '../fx/powerDemo';
import { queueAmbiente } from '../view/CourtView';

/**
 * (14-12-2026, usuario: PRUEBA) ambiente del partido detrás de la demostración a pantalla completa del METEORO, encuadrada como el partido, para
 * ajustar cómo queda en las partidas. Cuando el usuario avise, volver a null (EN ACCIÓN de siempre, en PERSONALIZAR y la TIENDA).
 * (14-12-2026, usuario) ya avisó: null, la cancha de siempre de EN ACCIÓN (como todas las demostraciones)
 */
export const APOC_TEST_AMBIENTE: string | null = null;

/**
 * (14-12-2026, usuario) EN ACCIÓN a PANTALLA COMPLETA: excepción solo para las ULTIS de rareza APOCALIPSIS (su cinemática no cabe en la tele del
 * diálogo). Al abrir el poder se abre sola; la X de arriba a la derecha la cierra y en la tele queda el botón VISUALIZAR (apocalypseVisualize) que
 * la vuelve a abrir. Se usa en PERSONALIZAR (ui/PowerDialog.ts) y en la TIENDA (ui/ShopPreviewDialog.ts).
 */
export function openFullscreenDemo(
  scene: Phaser.Scene,
  title: string,
  create: (parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect) => PowerDemo,
  onClose?: () => void,
): () => void {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const root = scene.add.container(0, 0).setDepth(9800).setScrollFactor(0);
  // fondo que tapa todo y se queda con los toques (no llegan a lo de atrás)
  root.add(scene.add.rectangle(0, 0, W, H, 0x02040c, 1).setOrigin(0).setInteractive());
  const stage = scene.add.container(0, 0);
  root.add(stage);
  const loading = scene.add.text(W / 2, H / 2, 'Preparando preview…', { fontFamily: FONT, fontSize: '22px', color: '#b9cdee' }).setOrigin(0.5);
  root.add(loading);
  // rótulo "● EN ACCIÓN · NOMBRE" y la X para cerrar
  const dot = scene.add.circle(26, 34, 6, 0xff4f5e, 1);
  const cap = scene.add.text(42, 34, title.toUpperCase(), { fontFamily: FONT, fontSize: '18px', color: '#ffffff', stroke: '#061431', strokeThickness: 5 }).setOrigin(0, 0.5).setLetterSpacing(2);
  fitText(cap, W - 140);
  scene.tweens.add({ targets: dot, alpha: 0.25, duration: 520, yoyo: true, repeat: -1 });
  const xg = scene.add.graphics({ x: W - 40, y: 36 });
  xg.fillStyle(0x06112b, 0.75).fillCircle(0, 0, 26);
  xg.lineStyle(3, 0xff2a14, 1).strokeCircle(0, 0, 26);
  xg.lineStyle(9, 0x06112b, 1).lineBetween(-10, -10, 10, 10).lineBetween(10, -10, -10, 10);
  xg.lineStyle(5, 0xffffff, 1).lineBetween(-10, -10, 10, 10).lineBetween(10, -10, -10, 10);
  const xHit = scene.add.zone(W - 40, 36, 76, 76).setInteractive({ useHandCursor: true });
  root.add([dot, cap, xg, xHit]);

  let demo: PowerDemo | null = null;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, close);
    prepare.remove();
    demo?.setActive(false);
    demo?.destroy();
    demo = null;
    scene.tweens.add({ targets: root, alpha: 0, duration: 140, onComplete: () => root.destroy() });
    onClose?.();
  };
  xHit.on('pointerup', close);
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 160 });
  // como en los diálogos: primero aparece la pantalla y después se arma la cancha. La escena se centra en el alto que queda bajo el rótulo
  const build = () => {
    if (closed) return;
    loading.setVisible(false);
    const amb = APOC_TEST_AMBIENTE && scene.textures.exists(APOC_TEST_AMBIENTE) ? APOC_TEST_AMBIENTE : null;
    setDemoAmbiente(amb);
    try {
      // (PRUEBA) con el ambiente, toda la pantalla como en el partido; sin él, bajo el rótulo
      demo = create(stage, { x: 0, y: 0, w: W, h: H }, amb ? { x: 0, y: 0, w: W, h: H } : { x: 0, y: 70, w: W, h: H - 110 });
    } finally {
      setDemoAmbiente(null);
    }
    demo.setActive(true);
  };
  const prepare = scene.time.delayedCall(80, () => {
    if (closed) return;
    const amb = APOC_TEST_AMBIENTE;
    if (!amb || scene.textures.exists(amb)) return build();
    // (PRUEBA) la imagen del ambiente se carga al abrir (no se carga fuera del partido)
    queueAmbiente(scene.load, amb);
    scene.load.once(Phaser.Loader.Events.COMPLETE, build);
    if (!scene.load.isLoading()) scene.load.start();
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
  return close;
}

/**
 * El contenido de la tele del diálogo para una ULTI APOCALIPSIS (en vez de la demostración pequeña): el meteorito girando y el botón VISUALIZAR,
 * que abre la pantalla completa. Devuelve los objetos (el que llama los mete en su capa y los borra).
 */
export function apocalypseVisualize(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number, onTap: () => void, withMeteor = true): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [];
  // (14-12-2026) withMeteor = false: SOLO el botón (PERSONALIZAR: va sobre la página de INFORMACIÓN, que ya muestra su icono y su fondo)
  if (withMeteor) {
    const bg = scene.add.graphics();
    bg.fillGradientStyle(0x190202, 0x190202, 0x4a0905, 0x4a0905, 1).fillRect(cx - w / 2, cy - h / 2, w, h);
    out.push(bg);
    const meteor = addMeteorPreview(scene, cx, cy - h * 0.1, Math.min(w, h) * 0.5);
    if (meteor) out.push(meteor);
  }
  const bw = Math.min(300, w - 60);
  out.push(arcadeButton(scene, cx, cy + h * (withMeteor ? 0.3 : 0.36), bw, 62, 'VISUALIZAR', onTap, { palette: 'red', pulse: true, noShadow: true }));
  return out;
}
