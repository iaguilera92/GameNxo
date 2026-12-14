import Phaser from 'phaser';

/** (cambio 949) cámaras de MUNDO extra (p. ej. el panel de abajo de la pantalla dividida del COMBO): no dibujan la interfaz ni lo que `hide` diga */
type WorldExtra = { cam: Phaser.Cameras.Scene2D.Camera; hide: (o: Phaser.GameObjects.GameObject) => boolean };
const extras = new WeakMap<Phaser.Scene, WorldExtra[]>();
/** (14-12-2026) objetos de MUNDO que la cámara principal NO dibuja (p. ej. tu personaje en el panel de arriba del COMBO dividido) */
const mainHide = new WeakMap<Phaser.Scene, (o: Phaser.GameObjects.GameObject) => boolean>();
/** (14-12-2026) la cámara principal deja de dibujar lo que hide diga (null = vuelve a dibujar todo). Se aplica en el siguiente cuadro */
export function setMainHide(scene: Phaser.Scene, hide: ((o: Phaser.GameObjects.GameObject) => boolean) | null) {
  if (hide) mainHide.set(scene, hide);
  else mainHide.delete(scene);
}

/**
 * Cámara de INTERFAZ separada de la del mundo.
 *
 * Phaser aplica el zoom de la cámara también a los objetos fijos en pantalla (scrollFactor 0), así que
 * un zoom al partido movería marcador, joystick y botones. Con esta cámara extra:
 *   - la cámara principal dibuja solo el mundo (cancha, personajes, pelota, efectos);
 *   - la cámara de interfaz dibuja solo lo fijo en pantalla (HUD, botones, diálogos, avisos), sin zoom.
 * La clasificación se repite antes de cada render, así que vale para objetos creados en cualquier momento
 * (popups, diálogos, banners…). Regla única: scrollFactorX === 0 → interfaz.
 * (cambio 949) Las cámaras de mundo extra (`addWorldCamera`) dibujan el mundo como la principal, salvo lo que excluyan.
 */
export function setupUiCamera(scene: Phaser.Scene) {
  const main = scene.cameras.main;
  const ui = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height, false, 'ui');
  ui.transparent = true;

  const classify = () => {
    const ex = extras.get(scene);
    const mh = mainHide.get(scene);
    for (const obj of scene.children.list) {
      const o = obj as Phaser.GameObjects.GameObject & { scrollFactorX?: number };
      const isUi = o.scrollFactorX === 0;
      let f = isUi ? main.id : ui.id;
      if (ex) for (const e of ex) if (isUi || e.hide(o)) f |= e.cam.id;
      if (mh && !isUi && mh(o)) f |= main.id;
      o.cameraFilter = f;
    }
  };
  classify();
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, classify);

  const onResize = (size: Phaser.Structs.Size) => ui.setSize(size.width, size.height);
  scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.PRE_RENDER, classify);
    scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    extras.delete(scene);
  });
  return ui;
}

/**
 * (cambio 949) Registra una cámara de MUNDO extra: no dibuja la interfaz (scrollFactor 0) ni los objetos para los que `hide` devuelva true.
 * Se dibuja ANTES de la cámara de interfaz (la interfaz queda encima). Devuelve la función que la quita del registro (llamarla antes de
 * borrar la cámara).
 */
export function addWorldCamera(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera, hide: WorldExtra['hide']) {
  const list = extras.get(scene) ?? [];
  const entry: WorldExtra = { cam, hide };
  list.push(entry);
  extras.set(scene, list);
  const cams = scene.cameras.cameras;
  const ui = scene.cameras.getCamera('ui');
  if (ui && cams.indexOf(cam) > cams.indexOf(ui)) {
    cams.splice(cams.indexOf(cam), 1);
    cams.splice(cams.indexOf(ui), 0, cam);
  }
  return () => {
    const l = extras.get(scene);
    const i = l ? l.indexOf(entry) : -1;
    if (l && i >= 0) l.splice(i, 1);
  };
}
