import Phaser from 'phaser';
import type { SkinId } from './skins';
import { FLO_PORTRAIT, GUS_PORTRAIT, ISA_PORTRAIT, JUN_PORTRAIT, MAT_PORTRAIT, NET_PORTRAIT, RIN_PORTRAIT, ZAC_PORTRAIT } from './passPortrait';

/**
 * Retratos estáticos de los personajes (menú, PERSONAJE y VS). Si una skin no tiene retrato,
 * `addPortrait` devuelve undefined y la escena usa el `Character` animado de siempre.
 *
 * `box` es la caja visible de la imagen (sin el margen transparente), en píxeles originales.
 */
interface PortraitDef {
  key: string;
  file: string;
  w: number;
  h: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

const PORTRAITS: Partial<Record<SkinId, PortraitDef>> = {
  mat: MAT_PORTRAIT,
  isa: ISA_PORTRAIT,
  jun: JUN_PORTRAIT,
  net: NET_PORTRAIT,
  zac: ZAC_PORTRAIT,
  flo: FLO_PORTRAIT,
  rin: RIN_PORTRAIT,
  gus: GUS_PORTRAIT,
  nxo: {
    key: 'portrait-nxo',
    file: 'personajes/Nxo/pj-nxo.webp',
    w: 1024, // (08-12-2026) retrato actualizado desde pj-nxo.png; croma verde quitado
    h: 1535,
    box: { x0: 118, y0: 15, x1: 992, y1: 1439 },
  },
  mai: {
    key: 'portrait-mai',
    file: 'assets/characters/mai_portrait.webp',
    w: 1122, // (21-11-2026) retrato nuevo (pj-mai.png sin el verde croma, con la hoja verde de la flor conservada)
    h: 1402,
    box: { x0: 110, y0: 7, x1: 1078, y1: 1374 },
  },
};

/**
 * Encola la carga de los retratos que falten (BootScene y el preload de Menu, Matchmaking, LanSearch y Eventos: tras un partido hay que volver a pedirlos,
 * ver `releasePortraits`).
 */
export function queuePortraitLoads(load: Phaser.Loader.LoaderPlugin) {
  for (const p of Object.values(PORTRAITS)) if (p && !load.textureManager.exists(p.key)) load.image(p.key, p.file);
}
/**
 * (09-12-2026, memoria) Libera los retratos que el partido no usa (~6 MB de memoria gráfica cada uno; son 9): quedan los de `keepSkins` (los que juegan).
 * MatchScene lo llama cuando la pantalla VS ya se quitó. Los scenes que los dibujan los vuelven a pedir en su preload con `queuePortraitLoads`.
 */
export function releasePortraits(scene: Phaser.Scene, keepSkins: readonly string[]) {
  const keep = new Set(keepSkins.map((s) => PORTRAITS[s as SkinId]?.key));
  for (const p of Object.values(PORTRAITS)) if (p && !keep.has(p.key) && scene.textures.exists(p.key)) scene.textures.remove(p.key);
}

/**
 * Pone el retrato con los pies (centro de la base visible) en (x, feetY) y `height` px de alto
 * visible. Devuelve undefined si la skin no tiene retrato o la imagen no cargó.
 */
export function addPortrait(scene: Phaser.Scene, skin: SkinId, x: number, feetY: number, height: number) {
  const p = PORTRAITS[skin];
  if (!p || !scene.textures.exists(p.key)) return undefined;
  const { x0, y0, x1, y1 } = p.box;
  const img = scene.add.image(x, feetY, p.key);
  img.setOrigin((x0 + x1) / 2 / p.w, y1 / p.h);
  img.setScale(height / (y1 - y0));
  return img;
}

/** (03-12-2026) datos del retrato de una skin (undefined = no tiene): el PERFIL lo recorta a su manera */
export function portraitDef(skin: string): PortraitDef | undefined {
  return PORTRAITS[skin as SkinId];
}
