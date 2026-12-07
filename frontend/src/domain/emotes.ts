/**
 * EMOTES (las caritas del partido): datos puros, sin Phaser.
 * Los emotes comunes son compartidos (`emote:<id>`). Cada legendario se desbloquea
 * para un personaje (`emote:<id>:<skin>`).
 */
import { CATALOG } from '../characters/catalog';
import type { PlayerState } from './player';

export type EmoteKind = 'happy' | 'cool' | 'wow' | 'cry' | 'shades' | 'treasure'; // cry = LLORANDO; LEGENDARIOS animados (18-11-2026): shades = LENTES, treasure = TESORO
export const EMOTES: EmoteKind[] = ['happy', 'cool', 'wow', 'cry', 'shades', 'treasure'];
export const MAX_EQUIPPED_EMOTES = 6;
/** Emotes LEGENDARIOS (animados, ui/Emotes.ts EMOTE_ANIM). */
export const LEGENDARY_EMOTES = ['shades', 'treasure'] as const satisfies readonly EmoteKind[];
export type LegendaryEmoteKind = (typeof LEGENDARY_EMOTES)[number];

const LEGENDARY_EMOTE_CHARACTERS = {
  nxo: LEGENDARY_EMOTES,
  mai: LEGENDARY_EMOTES,
  mat: LEGENDARY_EMOTES,
  isa: LEGENDARY_EMOTES,
  jun: LEGENDARY_EMOTES,
  net: LEGENDARY_EMOTES,
  zac: LEGENDARY_EMOTES,
  rin: LEGENDARY_EMOTES,
  flo: LEGENDARY_EMOTES,
} as const;
export type LegendaryEmoteSkin = keyof typeof LEGENDARY_EMOTE_CHARACTERS;
export type LegendaryEmoteItem = `emote:${LegendaryEmoteKind}:${LegendaryEmoteSkin}`;

export const legendaryEmoteItem = (kind: LegendaryEmoteKind, skin: LegendaryEmoteSkin): LegendaryEmoteItem => `emote:${kind}:${skin}`;
export const LEGENDARY_EMOTE_VARIANTS = (Object.keys(LEGENDARY_EMOTE_CHARACTERS) as LegendaryEmoteSkin[])
  .flatMap((skin) => LEGENDARY_EMOTE_CHARACTERS[skin].map((kind) => ({ skin, kind, item: legendaryEmoteItem(kind, skin) })));

export const LEGACY_LEGENDARY_EMOTE_ITEMS = {
  'emote:shades': legendaryEmoteItem('shades', 'nxo'),
  'emote:treasure': legendaryEmoteItem('treasure', 'mai'),
} as const;

export const isLegendaryEmote = (kind: EmoteKind): kind is LegendaryEmoteKind => kind === 'shades' || kind === 'treasure';

export const hasEmoteVariant = (kind: EmoteKind, skin: string): boolean =>
  !isLegendaryEmote(kind) || LEGENDARY_EMOTE_VARIANTS.some((variant) => variant.skin === skin && variant.kind === kind);

/** Emotes comunes y legendarios del personaje con el que juega. */
export function ownedEmotes(owned: readonly string[], skin: string): EmoteKind[] {
  return EMOTES.filter((kind) => hasEmoteVariant(kind, skin) && owned.includes(isLegendaryEmote(kind) ? `emote:${kind}:${skin}` : `emote:${kind}`));
}

export type EmoteLoadouts = Partial<Record<string, EmoteKind[]>>;

function validSelection(list: readonly unknown[], available: readonly EmoteKind[]): EmoteKind[] {
  return [...new Set(list.filter((kind): kind is EmoteKind => available.includes(kind as EmoteKind)))].slice(0, MAX_EQUIPPED_EMOTES);
}

/** Una selección propia, incluso vacía, tiene prioridad sobre la selección predeterminada. */
export function equippedEmotes(player: Readonly<PlayerState>, skin: string): EmoteKind[] {
  const available = ownedEmotes(player.owned, skin);
  const { emotes, emoteDefaultsFrom } = player.equipped;
  const saved = emotes?.[skin] ?? (emoteDefaultsFrom ? emotes?.[emoteDefaultsFrom] : undefined);
  return Array.isArray(saved) ? validSelection(saved, available) : available.slice(0, MAX_EQUIPPED_EMOTES);
}

export function sanitizeEmoteLoadouts(raw: unknown, owned: readonly string[]): EmoteLoadouts | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entries = (raw as Record<string, unknown>);
  const loadouts: EmoteLoadouts = {};
  for (const { id } of CATALOG) {
    const saved = entries[id];
    if (owned.includes(`skin:${id}`) && Array.isArray(saved)) loadouts[id] = validSelection(saved, ownedEmotes(owned, id));
  }
  return Object.keys(loadouts).length ? loadouts : undefined;
}
