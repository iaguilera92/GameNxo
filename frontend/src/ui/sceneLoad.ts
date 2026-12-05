import Phaser from 'phaser';

/** Espera la tanda actual mientras la escena sigue visible. */
export function afterSceneLoad(scene: Phaser.Scene, ready: () => void) {
  const { load, events } = scene;
  if (!load.isLoading() && !load.list.size) {
    ready();
    return;
  }
  const clear = () => load.off(Phaser.Loader.Events.COMPLETE, complete);
  const complete = () => {
    events.off(Phaser.Scenes.Events.SHUTDOWN, clear);
    if (scene.sys.isActive()) ready();
  };
  events.once(Phaser.Scenes.Events.SHUTDOWN, clear);
  load.once(Phaser.Loader.Events.COMPLETE, complete);
  if (!load.isLoading()) load.start();
}
