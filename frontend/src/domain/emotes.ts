/**
 * EMOTES (las caritas del partido): datos puros, sin Phaser.
 * (09-12-2026, usuario) NINGÚN emote es compartido: cada uno es de un personaje (`emote:<id>:<skin>`) y se gana jugando
 * (Pase, MAESTRÍA). Los `emote:<id>` de antes (comunes compartidos) se convierten en el del personaje equipado (migrate.ts).
 */
import { CATALOG } from '../characters/catalog';
import type { PlayerState } from './player';

export type EmoteKind = 'happy' | 'cool' | 'wow' | 'cry' | 'furious' | 'laugh2' | 'nervous' | 'heartbreak' | 'shades' | 'treasure'; // cry = LLORANDO; LEGENDARIOS animados (18-11-2026): shades = LENTES, treasure = TESORO
export const EMOTES: EmoteKind[] = ['happy', 'cool', 'wow', 'cry', 'furious', 'laugh2', 'nervous', 'heartbreak', 'shades', 'treasure']; // (09-12-2026) furious = FURIOSO, laugh2 = RISA 2, nervous = NERVIOSO, heartbreak = CORAZÓN ROTO
export const MAX_EQUIPPED_EMOTES = 6;
/** Emotes LEGENDARIOS (animados, ui/Emotes.ts EMOTE_ANIM). */
export const LEGENDARY_EMOTES = ['shades', 'treasure'] as const satisfies readonly EmoteKind[];
export type LegendaryEmoteKind = (typeof LEGENDARY_EMOTES)[number];
/** Emotes comunes (no animados). */
export const COMMON_EMOTES = ['happy', 'cool', 'wow', 'cry', 'furious', 'laugh2', 'nervous', 'heartbreak'] as const satisfies readonly EmoteKind[];
/** (09-12-2026, usuario) reacciones nuevas que solo tienen arte algunos personajes (el resto, cuando se dibujen). */
export const EMOTE_ONLY_SKINS: Partial<Record<EmoteKind, readonly string[]>> = { furious: ['nxo'], laugh2: ['nxo'], nervous: ['nxo'], heartbreak: ['nxo'] };
const hasArt = (kind: EmoteKind, skin: string) => EMOTE_ONLY_SKINS[kind]?.includes(skin) ?? true;

/** Personajes con arte de emotes (GUS aún no tiene). */
export const EMOTE_ART_SKINS = ['nxo', 'mai', 'mat', 'isa', 'jun', 'net', 'zac', 'rin', 'flo'] as const;
export type EmoteSkin = (typeof EMOTE_ART_SKINS)[number];
export type LegendaryEmoteSkin = EmoteSkin;
export type EmoteItem = `emote:${EmoteKind}:${EmoteSkin}`;
export type LegendaryEmoteItem = `emote:${LegendaryEmoteKind}:${EmoteSkin}`;
export interface EquippedEmote { kind: EmoteKind; skin: string }

export const isEmoteSkin = (skin: unknown): skin is EmoteSkin => typeof skin === 'string' && (EMOTE_ART_SKINS as readonly string[]).includes(skin);
export const emoteItem = (kind: EmoteKind, skin: EmoteSkin): EmoteItem => `emote:${kind}:${skin}`;
export const legendaryEmoteItem = (kind: LegendaryEmoteKind, skin: EmoteSkin): LegendaryEmoteItem => `emote:${kind}:${skin}`;
/** Todas las reacciones que existen: cada tipo para cada personaje. */
export const EMOTE_VARIANTS = EMOTE_ART_SKINS.flatMap((skin) => EMOTES.filter((kind) => hasArt(kind, skin)).map((kind) => ({ skin, kind, item: emoteItem(kind, skin) })));
export const COMMON_EMOTE_VARIANTS = EMOTE_VARIANTS.filter(({ kind }) => !isLegendaryEmote(kind));
export const LEGENDARY_EMOTE_VARIANTS = EMOTE_ART_SKINS.flatMap((skin) => LEGENDARY_EMOTES.map((kind) => ({ skin, kind, item: legendaryEmoteItem(kind, skin) })));

export const LEGACY_LEGENDARY_EMOTE_ITEMS = {
  'emote:shades': legendaryEmoteItem('shades', 'nxo'),
  'emote:treasure': legendaryEmoteItem('treasure', 'mai'),
} as const;
/** (09-12-2026) `emote:<común>` de antes (compartido) -> el de `skin` (o NXO). */
export function legacyCommonEmoteItem(raw: unknown, skin: unknown): EmoteItem | undefined {
  if (typeof raw !== 'string' || !raw.startsWith('emote:')) return undefined;
  const kind = raw.slice(6);
  return (COMMON_EMOTES as readonly string[]).includes(kind) ? emoteItem(kind as EmoteKind, isEmoteSkin(skin) ? skin : 'nxo') : undefined;
}

export function isLegendaryEmote(kind: EmoteKind): kind is LegendaryEmoteKind { return kind === 'shades' || kind === 'treasure'; }

export const hasEmoteVariant = (kind: EmoteKind, skin: string): boolean =>
  EMOTE_VARIANTS.some((variant) => variant.skin === skin && variant.kind === kind);

/** Tipos de emote desbloqueados, independientemente de qué arte tenga asignado el jugador. */
export function ownedEmotes(owned: readonly string[], _skin?: string): EmoteKind[] {
  return EMOTES.filter((kind) => EMOTE_VARIANTS.some(({ item, kind: variantKind }) => variantKind === kind && owned.includes(item)));
}

export function ownedEmoteVariants(owned: readonly string[]): EquippedEmote[] {
  return EMOTE_VARIANTS.filter(({ item }) => owned.includes(item)).map(({ kind, skin }) => ({ kind, skin }));
}

export type EmoteLoadouts = Partial<Record<string, EquippedEmote[]>>;

const keyOf = ({ kind, skin }: EquippedEmote) => `${kind}:${skin}`;

function validSelection(list: readonly unknown[], owned: readonly string[], fallbackSkin: string): EquippedEmote[] {
  const available = ownedEmoteVariants(owned);
  const valid = list.flatMap((raw): EquippedEmote[] => {
    if (typeof raw === 'string' && EMOTES.includes(raw as EmoteKind)) {
      const kind = raw as EmoteKind;
      const match = available.find((emote) => emote.kind === kind && emote.skin === fallbackSkin) ?? available.find((emote) => emote.kind === kind);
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
    : validSelection([...ownedEmoteVariants(player.owned)].sort((a, b) => Number(b.skin === skin) - Number(a.skin === skin)), player.owned, skin);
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
