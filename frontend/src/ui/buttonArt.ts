import type Phaser from 'phaser';

/**
 * Arte de los botones del partido (DASH, SMASH y los dos saques).
 * Los originales (public/assets/btn-*.webp, 1312x1199) se reducen con `node tools/make-button-sprites.mjs`
 * a public/assets/ui/*.webp (256x256, recortados al círculo): son los que carga MatchScene.
 * Si una imagen falta, el botón se dibuja con formas (como antes), así que nunca queda vacío.
 */
export const BUTTON_ART = {
  dash: { key: 'ui-btn-dash', file: 'assets/ui/btn-dash.webp' },
  smash: { key: 'ui-btn-smash', file: 'assets/ui/btn-smash.webp' },
  serve: { key: 'ui-btn-saque', file: 'assets/ui/btn-saque.webp' },
  spin: { key: 'ui-btn-saque-efecto', file: 'assets/ui/btn-saque-efecto.webp' },
  // (21-11-2026, usuario) la ULTI: el botón del ESPECIAL pasa a este arte (rayo blanco sobre azul noche) cuando hay una ULTI equipada (AbilityButton.setInferno)
  ulti: { key: 'ui-btn-ulti', file: 'assets/ui/btn-ulti.webp' },
  // (21-11-2026, usuario) botones de EMOTES y RENDIRSE del partido: se ven opacos en reposo (no estorban) y se aclaran al pulsarlos
  emotes: { key: 'ui-btn-emotes', file: 'assets/ui/btn-emotes.webp' },
  surrender: { key: 'ui-btn-rendirse', file: 'assets/ui/btn-rendirse.webp' },
} as const;

/**
 * (09-12-2026, usuario) BOTONES de los DEFENSIVOS (tools/build-def-buttons.py → assets/ui/btn-def-<id>.webp, 256, recortados al disco): el botón del
 * partido muestra el DEFENSIVO equipado y PERSONALIZAR / Tienda usan la misma imagen. El DASH usa btn-dash; el de la mascota (perro) aún no.
 */
// (09-12-2026, usuario) 'slowmo' ya no: su imagen era la del TIEMPO LENTO (reloj); el METEORO usa su icono dibujado (ui/icons.ts drawMeteorIcon)
// hasta que haya una imagen nueva (assets/ui/btn-def-slowmo.webp, con tools/build-def-buttons.py)
const DEF_BUTTON_IDS = ['blink', 'shadow', 'jump', 'flip', 'skate', 'lightning', 'flash', 'wings'] as const;
export function defButtonKey(id: string): string | null {
  if (id === 'dash') return BUTTON_ART.dash.key;
  return (DEF_BUTTON_IDS as readonly string[]).includes(id) ? `ui-btn-def-${id}` : null;
}
export function queueDefButtonArt(load: Phaser.Loader.LoaderPlugin, only?: string) {
  for (const id of DEF_BUTTON_IDS) {
    if (only && id !== only) continue;
    const key = `ui-btn-def-${id}`;
    if (!load.textureManager.exists(key)) load.image(key, `assets/ui/btn-def-${id}.webp`);
  }
}
/** Imagen del botón de un DEFENSIVO con `r` de radio (el del disco dibujado al que reemplaza); null si no hay imagen (se dibuja como antes). */
export function addDefButton(scene: Phaser.Scene, x: number, y: number, id: string, r: number): Phaser.GameObjects.Image | null {
  const key = defButtonKey(id);
  if (!key || id === 'dash' || !scene.textures.exists(key)) return null;
  return scene.add.image(x, y, key).setDisplaySize(r * 2.1, r * 2.1);
}

export function queueButtonArt(load: Phaser.Loader.LoaderPlugin) {
  for (const a of Object.values(BUTTON_ART)) if (!load.textureManager.exists(a.key)) load.image(a.key, a.file);
}
