import type Phaser from 'phaser';
import { BP_SEASON } from '../domain/battlePassConfig';
import { GUS } from './catalog';

/**
 * Retratos de personajes usados en la Tienda, el Pase y el selector de personajes.
 *
 * `box` es la caja visible de la imagen (sin el margen transparente), en píxeles originales.
 */
export interface PassPortrait {
  key: string;
  file: string;
  w: number;
  h: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export const JUN_PORTRAIT: PassPortrait = { key: 'portrait-jun', file: 'assets/characters/jun_portrait.webp', w: 1024, h: 1536, box: { x0: 131, y0: 27, x1: 987, y1: 1501 } };

export const GUS_PORTRAIT: PassPortrait = { key: 'portrait-gus', file: 'assets/characters/gus_portrait_v4.webp', w: 1024, h: 1536, box: { x0: 32, y0: 3, x1: 1016, y1: 1536 } };

export const ANT_PORTRAIT: PassPortrait = { key: 'portrait-ant', file: 'assets/characters/ant_portrait.webp', w: 1024, h: 1536, box: { x0: 75, y0: 32, x1: 975, y1: 1486 } }; // (03-12-2026) diseño nuevo, en HD (de personajes/Ant/pj-ant.png)

export const PASS_PORTRAITS: Record<string, PassPortrait> = {
  mai: { key: 'portrait-mai', file: 'assets/characters/mai_portrait.webp', w: 1122, h: 1402, box: { x0: 110, y0: 7, x1: 1078, y1: 1374 } },
  jun: JUN_PORTRAIT, // (03-12-2026) ya no es del Pase (está en la Tienda): se deja por si algún premio suyo queda guardado
  ant: ANT_PORTRAIT,
};

export const MAT_PORTRAIT: PassPortrait = { key: 'portrait-mat', file: 'assets/characters/mat_portrait.webp', w: 1024, h: 1536, box: { x0: 129, y0: 65, x1: 972, y1: 1475 } };
export const ISA_PORTRAIT: PassPortrait = { key: 'portrait-isa', file: 'assets/characters/isa_portrait.webp', w: 1122, h: 1402, box: { x0: 131, y0: 10, x1: 1040, y1: 1382 } };
export const NET_PORTRAIT: PassPortrait = { key: 'portrait-net', file: 'assets/characters/net_portrait.webp', w: 1024, h: 1536, box: { x0: 81, y0: 92, x1: 997, y1: 1513 } }; // (12-12-2026) retrato actualizado con pecho algo más lleno y chaqueta deportiva cerrada
export const ZAC_PORTRAIT: PassPortrait = { key: 'portrait-zac', file: 'assets/characters/zac_portrait.webp', w: 1024, h: 1536, box: { x0: 79, y0: 8, x1: 976, y1: 1511 } };
export const FLO_PORTRAIT: PassPortrait = { key: 'portrait-flo', file: 'assets/characters/flo_portrait.webp', w: 1072, h: 1467, box: { x0: 152, y0: 14, x1: 947, y1: 1430 } }; // (12-12-2026) retrato actualizado: cara inspirada en referencia, pupilas negras y piernas un poco más anchas

export const RIN_PORTRAIT: PassPortrait = { key: 'portrait-rin', file: 'assets/characters/rin_portrait.webp', w: 1122, h: 1402, box: { x0: 77, y0: 0, x1: 1043, y1: 1388 } };

/** Retrato alternativo para los selectores (undefined = no tiene). */
export function rosterPortrait(skin: string): PassPortrait | undefined {
  if (skin === 'mat') return MAT_PORTRAIT;
  if (skin === 'isa') return ISA_PORTRAIT;
  if (skin === 'net') return NET_PORTRAIT;
  if (skin === 'zac') return ZAC_PORTRAIT;
  if (skin === 'flo') return FLO_PORTRAIT;
  if (skin === 'rin') return RIN_PORTRAIT;
  if (skin === GUS.id) return GUS_PORTRAIT;
  return PASS_PORTRAITS[skin];
}

/** el personaje del último nivel del Pase de esta temporada (el de BP_SEASON; sin personaje, Mai) */
export function passHeroSkin(): string {
  const last = BP_SEASON.tiers[BP_SEASON.tiers.length - 1].free;
  return last.kind === 'character' ? last.skin : 'mai';
}

/** retrato de un personaje del Pase (undefined = no tiene) */
export function passPortrait(skin: string): PassPortrait | undefined {
  return PASS_PORTRAITS[skin];
}

/** encola la carga de todos los retratos del Pase que aún no estén (las escenas del Pase y de la Tienda) */
export function queuePassPortraits(scene: Phaser.Scene) {
  for (const p of Object.values(PASS_PORTRAITS)) if (!scene.textures.exists(p.key)) scene.load.image(p.key, p.file);
}
