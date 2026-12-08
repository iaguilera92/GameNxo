import type Phaser from 'phaser';
import type { MascotaId } from '../domain/player';

export const MASCOTA_PERRO_PERFIL = 'mascota-perro-perfil';
export const MASCOTA_PERRO_CORRIENDO = 'mascota-perro-corriendo';
export const MASCOTA_PERRO_QUIETO = 'mascota-perro-quieto';
export const MASCOTA_PERRO_PATITAS = 'mascota-perro-patitas';
export const MASCOTA_PERRO_ANIM = 'mascota-perro-run';
export const MASCOTA_PERRO_IDLE_ANIM = 'mascota-perro-idle';
export const MASCOTA_PERRO_PATITAS_ANIM = 'mascota-perro-patitas-anim';

export function queueMascotaPerfil(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (id === 'perro' && !load.textureManager.exists(MASCOTA_PERRO_PERFIL)) {
    load.image(MASCOTA_PERRO_PERFIL, 'assets/mascotas/perro-perfil.webp');
  }
}

/**
 * (09-12-2026, usuario) la mascota junto al personaje (menú y PERSONALIZAR): a su DERECHA, sentada a sus pies y del alto de la rodilla al pie.
 *  heightK: alto de la mascota / alto visible del personaje · bodyK: mitad del ancho del CUERPO / ancho visible (el retrato lleva la raqueta a un lado)
 */
export const PET_BESIDE = { heightK: 0.36, bodyK: 0.3 }; // (09-12-2026, usuario) un poco más grande (antes 0,3)

/**
 * Coloca el perfil de la mascota a la derecha de un personaje cuyos pies están en (`heroX`, `feetY`), con `heroH` de alto y `heroW` de ancho visibles.
 */
export function placePetBeside<T extends Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>(pet: T, heroX: number, feetY: number, heroW: number, heroH: number, maxRight = Infinity) {
  const h = heroH * PET_BESIDE.heightK;
  const w = (h * pet.width) / pet.height;
  // `maxRight`: borde derecho que no pasa (el menú: el borde de la pantalla y la card de RIESGO)
  return pet.setOrigin(0.5, 1).setDisplaySize(w, h).setPosition(Math.min(heroX + heroW * PET_BESIDE.bodyK + w * 0.5, maxRight - w * 0.5), feetY);
}

/**
 * (09-12-2026, usuario) SOMBRA de la mascota en el suelo, como la del personaje (elipse oscura bajo los pies). Con la mascota ya colocada
 * (origen abajo): ancho = `widthK` de su ancho visible, alto 1/3 del ancho, justo debajo de ella (profundidad - 0.01).
 */
export function addPetShadow(scene: Phaser.Scene, pet: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, color = 0x000000, alpha = 0.3, widthK = 0.68) { // (09-12-2026, usuario) un poco menos grande (antes 0,85)
  const w = pet.displayWidth * widthK;
  return scene.add.ellipse(pet.x, pet.y - w * 0.06, w, w / 3, color, alpha).setDepth(pet.depth - 0.01);
}

/**
 * (09-12-2026, usuario) la mascota en REPOSO (hoja perro-quieto, 8 cuadros en bucle, la misma del partido) para el menú y PERSONALIZAR; mira hacia la
 * IZQUIERDA (hacia el personaje, que queda a su izquierda). Sin la hoja, el perfil quieto de siempre. undefined = no hay arte cargado.
 */
export function addPetIdle(scene: Phaser.Scene, id?: MascotaId): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | undefined {
  if (id !== 'perro') return undefined;
  if (scene.textures.exists(MASCOTA_PERRO_QUIETO)) {
    if (!scene.anims.exists(MASCOTA_PERRO_IDLE_ANIM)) {
      scene.anims.create({ key: MASCOTA_PERRO_IDLE_ANIM, frames: scene.anims.generateFrameNumbers(MASCOTA_PERRO_QUIETO, { start: 0, end: 7 }), frameRate: 6, repeat: -1 });
    }
    return scene.add.sprite(0, 0, MASCOTA_PERRO_QUIETO, 0).setFlipX(true).play(MASCOTA_PERRO_IDLE_ANIM);
  }
  return scene.textures.exists(MASCOTA_PERRO_PERFIL) ? scene.add.image(0, 0, MASCOTA_PERRO_PERFIL) : undefined;
}

export function queueMascotaCorriendo(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (id === 'perro' && !load.textureManager.exists(MASCOTA_PERRO_CORRIENDO)) {
    load.spritesheet(MASCOTA_PERRO_CORRIENDO, 'assets/mascotas/perro-corriendo.webp', { frameWidth: 192, frameHeight: 192 });
  }
}

export function queueMascotaQuieto(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (id === 'perro' && !load.textureManager.exists(MASCOTA_PERRO_QUIETO)) {
    load.spritesheet(MASCOTA_PERRO_QUIETO, 'assets/mascotas/perro-quieto.webp', { frameWidth: 192, frameHeight: 192 });
  }
}

export function queueMascotaPatitas(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (id === 'perro' && !load.textureManager.exists(MASCOTA_PERRO_PATITAS)) {
    load.spritesheet(MASCOTA_PERRO_PATITAS, 'assets/mascotas/perro-patitas.webp', { frameWidth: 192, frameHeight: 192 });
  }
}
