/**
 * EMOTES (las caritas del partido): datos puros, sin Phaser.
 * Los emotes comunes son compartidos (`emote:<id>`) y pueden usar el arte de cualquier
 * personaje. Cada legendario se desbloquea para un personaje (`emote:<id>:<skin>`).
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
export interface EquippedEmote { kind: EmoteKind; skin: string }

export const legendaryEmoteItem = (kind: LegendaryEmoteKind, skin: LegendaryEmoteSkin): LegendaryEmoteItem => `emote:${kind}:${skin}`;
export const LEGENDARY_EMOTE_VARIANTS = (Object.keys(LEGENDARY_EMOTE_CHARACTERS) as LegendaryEmoteSkin[])
  .flatMap((skin) => LEGENDARY_EMOTE_CHARACTERS[skin].map((kind) => ({ skin, kind, item: legendaryEmoteItem(kind, skin) })));
export const EMOTE_ART_SKINS = Object.keys(LEGENDARY_EMOTE_CHARACTERS) as LegendaryEmoteSkin[];

export const LEGACY_LEGENDARY_EMOTE_ITEMS = {
  'emote:shades': legendaryEmoteItem('shades', 'nxo'),
  'emote:treasure': legendaryEmoteItem('treasure', 'mai'),
} as const;

export const isLegendaryEmote = (kind: EmoteKind): kind is LegendaryEmoteKind => kind === 'shades' || kind === 'treasure';

export const hasEmoteVariant = (kind: EmoteKind, skin: string): boolean =>
  !isLegendaryEmote(kind) || LEGENDARY_EMOTE_VARIANTS.some((variant) => variant.skin === skin && variant.kind === kind);

/** Tipos de emote desbloqueados, independientemente de qué arte tenga asignado el jugador. */
export function ownedEmotes(owned: readonly string[], _skin?: string): EmoteKind[] {
  return EMOTES.filter((kind) => isLegendaryEmote(kind)
    ? LEGENDARY_EMOTE_VARIANTS.some(({ item, kind: variantKind }) => variantKind === kind && owned.includes(item))
    : owned.includes(`emote:${kind}`));
}

export function ownedEmoteVariants(owned: readonly string[]): EquippedEmote[] {
  const common = EMOTE_ART_SKINS.flatMap((skin) => EMOTES
    .filter((kind) => !isLegendaryEmote(kind) && owned.includes(`emote:${kind}`))
    .map((kind) => ({ kind, skin })));
  const legendary = LEGENDARY_EMOTE_VARIANTS
    .filter(({ item }) => owned.includes(item))
    .map(({ kind, skin }) => ({ kind, skin }));
  return [...common, ...legendary];
}

export type EmoteLoadouts = Partial<Record<string, EquippedEmote[]>>;

const keyOf = ({ kind, skin }: EquippedEmote) => `${kind}:${skin}`;

function validSelection(list: readonly unknown[], owned: readonly string[], fallbackSkin: string): EquippedEmote[] {
  const available = ownedEmoteVariants(owned);
  const valid = list.flatMap((raw): EquippedEmote[] => {
    if (typeof raw === 'string' && EMOTES.includes(raw as EmoteKind)) {
      const kind = raw as EmoteKind;
      const match = isLegendaryEmote(kind)
        ? available.find((emote) => emote.kind === kind)
        : available.find((emote) => emote.kind === kind && emote.skin === fallbackSkin) ?? available.find((emote) => emote.kind === kind);
      return match ? [match] : [];
    }
    if (!raw || typeof raw !== 'object') return [];
    const { kind, skin } = raw as Partial<EquippedEmote>;
    if (!EMOTES.includes(kind as EmoteKind) || typeof skin !== 'string') return [];
    const match = available.find((emote) => emote.kind === kind && emote.skin === skin);
    return match ? [match] : [];
  });
  return [...new Map(valid.map((item) => [keyOf(item), item])).values()].slice(0, MAX_EQUIPPED_EMOTES);
}

/** Una selección propia, incluso vacía, tiene prioridad sobre la selección predeterminada. */
export function equippedEmotes(player: Readonly<PlayerState>, skin: string): EquippedEmote[] {
  const { emotes, emoteDefaultsFrom } = player.equipped;
  // Un único grupo compartido entre personajes. Se adopta la selección anterior
  // para conservar los emotes que el jugador ya tenía asignados.
  const saved = emotes?.['*'] ?? emotes?.[skin] ?? (emoteDefaultsFrom ? emotes?.[emoteDefaultsFrom] : undefined);
  return Array.isArray(saved)
    ? validSelection(saved, player.owned, emoteDefaultsFrom ?? skin)
    : validSelection(ownedEmoteVariants(player.owned).filter((emote) => emote.skin === skin || isLegendaryEmote(emote.kind)), player.owned, skin);
}

export function sanitizeEmoteLoadouts(raw: unknown, owned: readonly string[]): EmoteLoadouts | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entries = (raw as Record<string, unknown>);
  const loadouts: EmoteLoadouts = {};
  const shared = entries['*'];
  const previousSelections = Array.isArray(shared) ? shared : CATALOG
    .filter(({ id }) => owned.includes(`skin:${id}`))
    .flatMap(({ id }) => Array.isArray(entries[id])
      ? (entries[id] as unknown[]).map((item) => typeof item === 'string' ? { kind: item, skin: id } : item)
      : []);
  loadouts['*'] = validSelection(previousSelections, owned, 'nxo');
  for (const { id } of CATALOG) {
    const saved = entries[id];
    if (owned.includes(`skin:${id}`) && Array.isArray(saved)) loadouts[id] = validSelection(saved, owned, id);
  }
  return Object.keys(loadouts).length ? loadouts : undefined;
}
