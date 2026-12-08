import Phaser from 'phaser';

/**
 * (09-12-2026, rendimiento) Dibujo FIJO hecho con Graphics pasado a una textura (una sola vez por clave) y mostrado como imagen.
 * Un Graphics se vuelve a triangular entero en CADA cuadro aunque no cambie (los círculos y elipses rellenos pesan ~10 % de la CPU del partido);
 * una imagen cuesta casi nada. `draw` dibuja centrado en (0, 0) dentro de una caja de w x h; la textura se hace a `ss` veces el tamaño (nitidez
 * al hacer zoom la cámara) y la imagen se muestra a 1/ss. Solo para dibujos que NO cambian (si cambian, dejar el Graphics).
 */
export function bakedImage(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void, ss = 2): Phaser.GameObjects.Image {
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({}, false);
    g.scaleCanvas(ss, ss);
    g.translateCanvas(w / 2, h / 2);
    draw(g);
    g.generateTexture(key, Math.ceil(w * ss), Math.ceil(h * ss));
    g.destroy();
  }
  return scene.add.image(0, 0, key).setScale(1 / ss);
}
