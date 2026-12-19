/**
 * Operaciones del jugador: funciones puras (estado -> nuevo estado + resultado).
 * No guardan nada: eso lo hace playerStore. En el online, el servidor ejecutará estas mismas
 * funciones para validar (el cliente nunca decide sus monedas).
 */
import { MAX_LEVEL, xpToNext } from '../config';
import { validUsername } from '../../../backend/src/friends/playerName';
import type { AbilityId } from '../logic/Abilities';
import type { SkinId } from '../characters/skins';
import { type ItemId, type PlayerState, type StyleId, clonePlayer, itemId, owns } from './player';
import { priceFor, RENAME_PRICE, shopItem, TUTORIAL_DEFENSIVES, TUTORIAL_PRICE } from './shopCatalog';
import { GUIDE, TUTORIAL_GIFTS } from './tutorial';
import { UNLOCK_LEVEL } from './unlocks';
import { bpAddXpInPlace } from './battlePassConfig';
import { type ZoneStatKey, zoneStatMax, zoneStatsOf } from './zoneProgress';
import { MASTERY, MASTERY_MAX_POINTS, MASTERY_MYSTERY_DUP_CASH, MASTERY_MYSTERY_EMOTES, MASTERY_STYLE, masteryLevel, masteryReward, masteryStyleItem, passiveOf } from './characterPassives';
import { type InfernoPower, infernoOwned, isInfernoPower } from './infernoPowers';
import { type ChargeFxId, chargeFxOwned, isChargeFx } from './chargeFx';
import { type CharColorId, charColorOwned, isCharColor } from './charColors';
import { type SmashPower, isSmashPower, smashOwned } from './smashPowers';
import { type DefensivePower, defensiveOwned, isDefensivePower, petOfDefensive } from './defensivePowers';
import type { MascotaId } from './player';
import { petOwned, petsUnlocked } from './pets';

/** (09-12-2026, usuario) Guarda que las MASCOTAS están desbloqueadas aunque no haya llegado a PLATA (solo el MODO DESARROLLO: todo abierto). */
export function devUnlockPets(s: PlayerState): OpResult {
  if (s.petsUnlocked === true) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.petsUnlocked = true;
  return { ok: true, state: n };
}
import { type EmoteKind, emoteItem, equippedEmotes, hasEmoteVariant, isEmoteSkin, MAX_EQUIPPED_EMOTES, ownedEmoteVariants } from './emotes';

import { tally } from './earnings';
export type OpError =
  | 'invalid_amount'
  | 'not_enough_coins'
  | 'not_found'
  | 'not_available'
  | 'not_in_shop'
  | 'price_changed'
 | 'already_rerolled'
 | 'nothing_to_change'
  | 'level_too_low'
  | 'already_owned'
  | 'not_owned'
  | 'duplicate_ability'
  | 'emote_limit'
  | 'not_enough_cash'
  | 'real_money_only'
  | 'not_enough_rays'
  | 'stat_maxed'
  // (24-11-2026) pantalla de inicio (completeOnboarding)
  | 'already_done'
  | 'invalid_name'
  | 'invalid_skin';

export type OpResult<T = object> = ({ ok: true; state: PlayerState } & T) | { ok: false; error: OpError };

const fail = (error: OpError): { ok: false; error: OpError } => ({ ok: false, error });

export function toggleEquippedEmote(s: PlayerState, kind: EmoteKind, artSkin: string): OpResult {
  if (!ownedEmoteVariants(s.owned).some((emote) => emote.kind === kind && emote.skin === artSkin)) return fail('not_owned');
  const current = equippedEmotes(s, s.equipped.skin);
  const removing = current.some((emote) => emote.kind === kind && emote.skin === artSkin);
  if (!removing && current.length >= MAX_EQUIPPED_EMOTES) return fail('emote_limit');
  const emotes = removing
    ? current.filter((emote) => emote.kind !== kind || emote.skin !== artSkin)
    : [...current, { kind, skin: artSkin }];
  const equipped = { ...s.equipped, emotes: { ...s.equipped.emotes, '*': emotes }, emoteDefaultsFrom: s.equipped.skin === 'player' || s.equipped.skin === 'rival' ? undefined : s.equipped.skin };
  return { ok: true, state: { ...s, equipped } };
}

// ---------------------------------------------------------------- progresión

export interface XpGain {
  gained: number;
  levelsUp: number;
  before: { level: number; xp: number };
  after: { level: number; xp: number };
}

export function addXp(s: PlayerState, amount: number): OpResult<{ xp: XpGain }> {
  if (!Number.isFinite(amount) || amount < 0) return fail('invalid_amount');
  const n = clonePlayer(s);
  const before = { level: n.level, xp: n.xp };
  let levelsUp = 0;
  n.xp += Math.floor(amount);
  // toda la EXP ganada llena también el pase de batalla de la temporada
  bpAddXpInPlace(n, amount);
  while (n.level < MAX_LEVEL && n.xp >= xpToNext(n.level)) {
    n.xp -= xpToNext(n.level);
    n.level++;
    levelsUp++;
  }
  if (n.level >= MAX_LEVEL) {
    n.level = MAX_LEVEL;
    n.xp = 0;
  }
  return { ok: true, state: n, xp: { gained: Math.floor(amount), levelsUp, before, after: { level: n.level, xp: n.xp } } };
}

/** Progreso 0..1 dentro del nivel actual. */
export function levelProgress(p: { level: number; xp: number }) {
  if (p.level >= MAX_LEVEL) return 1;
  return p.xp / xpToNext(p.level);
}

// ---------------------------------------------------------------- monedas

/** Marca un aviso del tutorial como visto (idempotente). */
export function markTutorialSeen(s: PlayerState, id: string): OpResult {
  if (s.tutorial?.includes(id)) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.tutorial = [...(n.tutorial ?? []), id];
  return { ok: true, state: n };
}

export { USERNAME, parseFriendCode, validUsername } from '../../../backend/src/friends/playerName';

export function renamePlayer(s: PlayerState, raw: string): OpResult {
  const name = validUsername(raw);
  if (!name) return fail('invalid_name');
  if (name === s.name) return fail('nothing_to_change');
  if (s.gems < RENAME_PRICE.cash) return fail('not_enough_cash');
  return { ok: true, state: { ...s, name, gems: s.gems - RENAME_PRICE.cash } };
}
/**
 * (24-11-2026, usuario) PANTALLA DE INICIO: nombre de usuario y el ÚNICO personaje que se regala (los demás se desbloquean en la Tienda). Sin
 * vuelta atrás: solo vale una vez por cuenta. `playable` = ids de los personajes que se pueden elegir (CATALOG).
 */
export function completeOnboarding(s: PlayerState, name: string, skin: string, playable: readonly string[]): OpResult {
  if (s.onboarded) return fail('already_done');
  const n = validUsername(name);
  if (!n) return fail('invalid_name');
  if (!playable.includes(skin)) return fail('invalid_skin');
  const c = clonePlayer(s);
  c.name = n;
  // solo el elegido: fuera los personajes que traía el perfil nuevo por defecto
  c.owned = [...c.owned.filter((i) => !i.startsWith('skin:')), `skin:${skin}` as ItemId];
  c.equipped = { ...c.equipped, skin: skin as PlayerState['equipped']['skin'] };
  c.onboarded = true;
  return { ok: true, state: c };
}
/** ¿Falta la pantalla de inicio? Cuenta nueva (nivel 1, sin tutorial empezado) con el modo desarrollo apagado. */
export function needsOnboarding(s: Readonly<PlayerState>, devMode: boolean): boolean {
  return !devMode && !s.onboarded && s.level === 1 && !(s.tutorial?.length);
}

/** (24-11-2026, usuario) Da los REGALOS del tutorial de los niveles ya alcanzados que aún no tiene (idempotente; domain/tutorial.ts TUTORIAL_GIFTS). */
export function grantTutorialGifts(s: PlayerState): OpResult {
  const add = TUTORIAL_GIFTS.filter((g) => g.level <= s.level && !s.owned.includes(g.item as ItemId)).map((g) => g.item as ItemId);
  if (!add.length) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.owned = [...n.owned, ...add];
  return { ok: true, state: n };
}

/**
 * (cambio 966, usuario) TIENDA del tutorial (nivel 5, paso 'shop' de la guía): sin ninguno de los DEFENSIVOS del tutorial y con menos de
 * TUTORIAL_PRICE de dinero, el dinero se completa HASTA TUTORIAL_PRICE (p. ej. 7 -> 20): sin él no puede comprar el defensivo y la guía no
 * sigue. Fuera de ese paso, o si ya tiene un defensivo o el dinero, no cambia nada (idempotente). Lo valida el servidor ('tutorial.dinero').
 */
export function topUpTutorialShopCash(s: PlayerState): OpResult {
  // (18-12-2026, usuario: "si llega al nivel 5 y no tiene los 20, hay que darle un regalo para que continúe") ya no depende de que la guía esté justo en 'shop':
  // sirve desde el nivel de la tienda hasta que compra su DEFENSIVO (se marca GUIDE.shop). Así también cubre al que toca TIENDA con el PASE aún pendiente
  // o con una cuenta cuyo perfil del servidor llegó con otra guía
  if (s.level < UNLOCK_LEVEL.pass || (s.tutorial ?? []).includes(GUIDE.shop)) return { ok: true, state: s };
  if (TUTORIAL_DEFENSIVES.some((id) => s.owned.includes(id))) return { ok: true, state: s };
  if (s.gems >= TUTORIAL_PRICE) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.gems = TUTORIAL_PRICE;
  return { ok: true, state: n };
}
/** Suma DINERO virtual (billetes, gems): premios de la ruleta, del pase, etc. */
export function addCash(s: PlayerState, amount: number): OpResult {
  if (!Number.isInteger(amount) || amount < 0) return fail('invalid_amount');
  const n = clonePlayer(s);
  n.gems += amount;
  return { ok: true, state: n };
}

export function addCoins(s: PlayerState, amount: number): OpResult {
  if (!Number.isInteger(amount) || amount < 0) return fail('invalid_amount');
  const n = clonePlayer(s);
  n.coins += amount;
  return { ok: true, state: n };
}

export function spendCoins(s: PlayerState, amount: number): OpResult {
  if (!Number.isInteger(amount) || amount < 0) return fail('invalid_amount');
  if (s.coins < amount) return fail('not_enough_coins');
  const n = clonePlayer(s);
  n.coins -= amount;
  return { ok: true, state: n };
}

/**
 * Gasta 1 Rayo para mejorar exactamente 1% un atributo de Zona de un PERSONAJE (skin; por defecto el equipado), hasta 20 niveles.
 * Los Rayos son de la cuenta; los atributos, de cada personaje (docs/MAESTRIAS.md).
 */
export function upgradeZoneStat(s: PlayerState, stat: ZoneStatKey, skin: string = s.equipped.skin): OpResult {
  if (s.zone.rays < 1) return fail('not_enough_rays');
  if (zoneStatsOf(s.zone, skin)[stat] >= zoneStatMax(stat)) return fail('stat_maxed'); // (09-12-2026) DERRIBAR: 10
  const n = clonePlayer(s);
  n.zone.rays -= 1;
  const cur = zoneStatsOf(n.zone, skin);
  cur[stat] += 1;
  n.zone.stats[skin] = cur;
  return { ok: true, state: n };
}

/**
 * Suma un punto de maestría por victoria y deja pendiente el premio de cada nivel alcanzado.
 */
export function awardMastery(s: PlayerState, skin: string): OpResult<{ gained: number; before: number; after: number }> {
  const before = s.mastery?.[skin] ?? 0;
  if (!passiveOf(skin) || s.level < MASTERY.unlockLevel || before >= MASTERY_MAX_POINTS) return { ok: true, state: s, gained: 0, before, after: before };
  const after = before + 1;
  const level = masteryLevel(after);
  const n = clonePlayer(s);
  n.mastery = { ...n.mastery, [skin]: after };
  if (level > masteryLevel(before)) {
    n.masteryPending = { ...n.masteryPending, [skin]: [...(n.masteryPending?.[skin] ?? []), level] };
  }
  return { ok: true, state: n, gained: 1, before, after };
}

/** (cambio 834) `rng`: el PREMIO OCULTO lo sortea el servidor */
function claimMasteryRewardRaw(s: PlayerState, skin: string, level: number, rng: () => number = Math.random): OpResult<{ given: boolean; styleGranted?: boolean; emote?: EmoteKind; dupCash?: number }> {
  const pending = s.masteryPending?.[skin];
  if (!passiveOf(skin) || !pending?.includes(level) || level < 1 || level > masteryLevel(s.mastery?.[skin] ?? 0)) {
    return { ok: true, state: s, given: false };
  }
  const n = clonePlayer(s);
  const remaining = pending.filter((entry) => entry !== level);
  if (remaining.length) n.masteryPending![skin] = remaining;
  else {
    delete n.masteryPending![skin];
    if (Object.keys(n.masteryPending!).length === 0) delete n.masteryPending;
  }
  const { coins, coins2v2, cash, mystery } = masteryReward(level);
  n.coins += coins;
  n.coins2v2 = (n.coins2v2 ?? 0) + coins2v2;
  n.gems += cash;
  // PREMIO OCULTO: una reacción común DE ESTE PERSONAJE que no tengas (09-12-2026: ya no son compartidas); si ya tienes todas, dinero
  let emote: EmoteKind | undefined;
  let dupCash: number | undefined;
  if (mystery) {
    const pool = isEmoteSkin(skin) ? MASTERY_MYSTERY_EMOTES.filter((k) => hasEmoteVariant(k, skin) && !n.owned.includes(emoteItem(k, skin))) : [];
    if (pool.length && isEmoteSkin(skin)) {
      emote = pool[Math.floor(rng() * pool.length)];
      n.owned.push(emoteItem(emote, skin));
    } else {
      dupCash = MASTERY_MYSTERY_DUP_CASH;
      n.gems += dupCash;
    }
  }
  const styleItem = level === MASTERY_STYLE.level ? masteryStyleItem(skin) : undefined;
  const styleGranted = !!styleItem && !charColorOwned(n.owned, MASTERY_STYLE.color, skin);
  if (styleItem && styleGranted) n.owned.push(styleItem);
  return { ok: true, state: n, given: true, styleGranted, emote, dupCash };
}

/**
 * (03-12-2026, usuario) x2 del premio de MAESTRÍA (tras ver el anuncio): vuelve a dar las MONEDAS, MONEDAS 2V2 y DINERO del nivel (la reacción y el
 * estilo no se duplican). Solo un nivel ya cobrado (fuera de pendientes) y una sola vez por nivel y personaje.
 */
function claimMasteryAdBonusRaw(s: PlayerState, skin: string, level: number): OpResult<{ given: boolean }> {
  const done = s.masteryAdBonus?.[skin] ?? [];
  if (!passiveOf(skin) || !Number.isInteger(level) || level < 1 || level > masteryLevel(s.mastery?.[skin] ?? 0) ||
    s.masteryPending?.[skin]?.includes(level) || done.includes(level)) {
    return { ok: true, state: s, given: false };
  }
  const { coins, coins2v2, cash } = masteryReward(level);
  if (coins + coins2v2 + cash <= 0) return { ok: true, state: s, given: false };
  const n = clonePlayer(s);
  n.coins += coins;
  n.coins2v2 = (n.coins2v2 ?? 0) + coins2v2;
  n.gems += cash;
  n.masteryAdBonus = { ...n.masteryAdBonus, [skin]: [...done, level] };
  return { ok: true, state: n, given: true };
}

// ---------------------------------------------------------------- tienda / inventario

export function purchase(s: PlayerState, id: ItemId, offerPrice?: number): OpResult {
  if (owns(s, id)) return fail('already_owned');
  const item = shopItem(id);
  if (!item) return fail('not_found');
  if (!item.available) return fail('not_available');
  if (item.realMoneyOnly) return fail('real_money_only'); // solo con dinero real (CLP, aún sin pasarela de pago)
  if (s.level < item.minLevel) return fail('level_too_low');
  // la Tienda cobra DINERO: las monedas son la moneda competitiva (Ranked)
  const price = offerPrice ?? priceFor(item, s.level, s.owned);
  if (!Number.isInteger(price) || price < 0) return fail('invalid_amount');
  if (s.gems < price) return fail('not_enough_cash');
  const n = clonePlayer(s);
  n.gems -= price;
  n.owned.push(id);
  return { ok: true, state: n };
}

/** Desbloqueo gratuito (recompensas de nivel, eventos…). Idempotente. */
export function grantItem(s: PlayerState, id: ItemId): OpResult {
  if (owns(s, id)) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.owned.push(id);
  return { ok: true, state: n };
}

// ---------------------------------------------------------------- equipamiento

export function equipSkin(s: PlayerState, skin: SkinId): OpResult {
  if (!owns(s, itemId.skin(skin))) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.skin = skin;
  return { ok: true, state: n };
}

export function equipStyle(s: PlayerState, style: StyleId): OpResult {
  if (!owns(s, itemId.style(style))) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.style = style;
  return { ok: true, state: n };
}

/** Elige el poder del INFERNO (solo uno que tengas: fuego, el de tu personaje o uno comprado). */
/** Elige el poder del ESPECIAL / SMASH (solo uno que tengas: fuego o uno comprado). */
export function equipSmash(s: PlayerState, power: SmashPower): OpResult {
  if (!isSmashPower(power)) return fail('not_found');
  if (!smashOwned(s.owned, power)) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.smash = power;
  return { ok: true, state: n };
}

/** Elige el efecto de CARGA (solo uno que tengas: el clásico, el de tu personaje o uno comprado). */
export function equipCharge(s: PlayerState, fx: ChargeFxId): OpResult {
  if (!isChargeFx(fx)) return fail('not_found');
  if (!chargeFxOwned(s.owned, fx, s.equipped.skin)) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.charge = fx;
  return { ok: true, state: n };
}

/** Elige el ESTILO DE COLOR del personaje (solo uno que tengas: el clásico o uno ganado en el Pase). */
export function equipColor(s: PlayerState, id: CharColorId): OpResult {
  if (!isCharColor(id)) return fail('not_found');
  if (!charColorOwned(s.owned, id, s.equipped.skin)) return fail('not_owned'); // (19-11-2026) colores por personaje
  const n = clonePlayer(s);
  n.equipped.color = id;
  return { ok: true, state: n };
}

/** Elige el poder del DEFENSIVO (solo uno que tengas: el DASH o uno comprado). */
export function equipDefensive(s: PlayerState, power: DefensivePower): OpResult {
  if (!isDefensivePower(power)) return fail('not_found');
  if (!defensiveOwned(s.owned, power)) return fail('not_owned');
  // (usuario) el DEFENSIVO de una mascota solo con esa mascota puesta (se asigna en MASCOTAS)
  const pet = petOfDefensive(power);
  if (pet && s.equipped.mascota !== pet) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.defensive = power;
  return { ok: true, state: n };
}

/** (usuario) MASCOTAS: pone la mascota (gratis, con las MASCOTAS desbloqueadas en LIGA PLATA: domain/pets.ts). */
export function equipMascota(s: PlayerState, id: MascotaId): OpResult {
  if (!petsUnlocked(s) || !petOwned(s, id)) return fail('not_owned'); // (16-12-2026) las mascotas (menos JAMES) se compran
  const n = clonePlayer(s);
  n.equipped.mascota = id;
  return { ok: true, state: n };
}

/** (usuario) MASCOTAS · QUITAR: sin mascota; su DEFENSIVO (si estaba asignado) vuelve al DASH. */
export function unequipMascota(s: PlayerState): OpResult {
  const n = clonePlayer(s);
  delete n.equipped.mascota;
  if (n.equipped.defensive && petOfDefensive(n.equipped.defensive)) delete n.equipped.defensive;
  return { ok: true, state: n };
}

export function equipInferno(s: PlayerState, power: InfernoPower): OpResult {
  if (!isInfernoPower(power)) return fail('not_found');
  if (!infernoOwned(s.owned, power, s.equipped.skin)) return fail('not_owned');
  const n = clonePlayer(s);
  n.equipped.inferno = power;
  return { ok: true, state: n };
}

/** Equipa una habilidad en el slot 0 o 1. Si ya está en el otro slot, se intercambian. */
export function equipAbility(s: PlayerState, slot: 0 | 1, ability: AbilityId): OpResult {
  if (!owns(s, itemId.ability(ability))) return fail('not_owned');
  const n = clonePlayer(s);
  const other = slot === 0 ? 1 : 0;
  if (n.equipped.abilities[other] === ability) n.equipped.abilities[other] = n.equipped.abilities[slot];
  n.equipped.abilities[slot] = ability;
  if (n.equipped.abilities[0] === n.equipped.abilities[1]) return fail('duplicate_ability');
  return { ok: true, state: n };
}

/** (cambio 821) claimMasteryReward + lo ganado en 'maestria' (domain/earnings.ts) */
export function claimMasteryReward(...a: Parameters<typeof claimMasteryRewardRaw>): ReturnType<typeof claimMasteryRewardRaw> {
  return tally(a[0], claimMasteryRewardRaw(...a), 'maestria');
}

/** (cambio 821) claimMasteryAdBonus + lo ganado en 'maestria' (domain/earnings.ts) */
export function claimMasteryAdBonus(...a: Parameters<typeof claimMasteryAdBonusRaw>): ReturnType<typeof claimMasteryAdBonusRaw> {
  return tally(a[0], claimMasteryAdBonusRaw(...a), 'maestria');
}
