import type { SheetId } from './sheets';

type Point = readonly [number, number];
type BackAnchors = {
  contact: Point;
};

// Centros del cordaje en el cuadro de impacto de cada tira de 260 × 260.
const BACK_ANCHORS: Partial<Record<SheetId, BackAnchors>> = {
  flo: { contact: [172, 50] },
  gus: { contact: [172, 68] },
  isa: { contact: [172, 54] },
  jun: { contact: [172, 54] },
  mai: { contact: [171, 55] },
  mat: { contact: [171, 56] },
  net: { contact: [172, 58] },
  nxo: { contact: [171, 61] },
  rin: { contact: [169, 55] },
  zac: { contact: [172, 56] },
};

export function helicopterArt(id: SheetId) {
  const front = id.endsWith('-front');
  return {
    key: `${id}-helicopter`,
    file: `assets/characters/${id}-v2/helicopter.webp`,
    cell: 260,
    scale: front ? 0.65 : 1,
    originY: front ? 0.98 : 0.9,
    anchors: BACK_ANCHORS[id],
  };
}
