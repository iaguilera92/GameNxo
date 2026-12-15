/**
 * Convierte datos guardados (de cualquier versión, o corruptos) en un PlayerState válido.
 * v1 = antiguo Profile de logic/Profile.ts ('gamenxo.profile.v1'): se conservan nivel, XP,
 * nombre, skin y habilidades.
 */
import { sanitizePaidMatches } from './matchRewards';
import { MAX_LEVEL } from '../config';
import { CATALOG } from '../characters/catalog';
import { type ItemId, type ItemKind, type PlayerState, type StarterSkin, type StyleId, STARTER_ITEMS, itemId, newPlayer } from './player';
import { SHOP_ITEMS } from './shopCatalog';
import { sanitizeWheel } from './dailyWheel';
import { bpGrantClaimedItemsInPlace, sanitizeBattlePass } from './battlePass';
import { bpBackfillInPlace } from './battlePassConfig';
import { EMOTE_VARIANTS, LEGACY_LEGENDARY_EMOTE_ITEMS, legacyCommonEmoteItem, sanitizeEmoteLoadouts } from './emotes';
import { sanitizeRanked } from './ranked';
import { sanitizeLogin } from './dailyLogin';
import { sanitizeZoneProgress } from './zoneProgress';
import { sanitizeDefEvo } from './defensiveEvolution';
import { MASTERY_MAX_POINTS, MASTERY_STYLE, masteryStyleItem, sanitizeMastery, sanitizeMasteryPending } from './characterPassives';
import { infernoOwned, isInfernoPower } from './infernoPowers';
import { chargeFxOwned, isChargeFx } from './chargeFx';
import { CHAR_COLOR_LIST, COLOR_SKINS, type CharColorId, charColorItem, charColorOwned, isCharColor } from './charColors';
import { isSmashPower, smashOwned } from './smashPowers';
import { defensiveOwned, isDefensivePower } from './defensivePowers';
import { isTutorialId } from './tutorial';
import { parseAccount } from './account';
import { sanitizeChest } from './chest';
import { sanitizeRisk } from './riskMode';
import { sanitizeEarned } from './earnings';
import { sanitizeStats, sanitizeStatsOnline } from './matchStats';
import { sanitizeCoins2v2 } from './coins2v2';
import { sanitizeLeague2v2 } from './league2v2State';
import { isFrameId } from './profileFrames';
import { petsLeagueReached } from './pets';

/** Todos los ítems que existen (los demás ids guardados se descartan). */
// Mai deja de ser inicial (fue el premio del nivel 30 hasta el 21-11-2026, cuando lo reemplazó Jun); se conserva en perfiles antiguos.
const KNOWN_ITEMS = new Set<string>([
  ...STARTER_ITEMS,
  ...CATALOG.map(({ id }) => itemId.skin(id)),
  ...SHOP_ITEMS.map((i) => i.id),
  'charge:pulso', // (09-12-2026) regalo del tutorial, no está en la Tienda
  ...EMOTE_VARIANTS.map(({ item }) => item), // (09-12-2026) todas por personaje: `emote:<id>:<skin>`
  // estilos de color del personaje (premios del Pase; domain/charColors.ts)
  ...CHAR_COLOR_LIST.filter((c) => c.id !== 'classic').map((c) => itemId.color(c.id)),
  // (19-11-2026) y los de cada personaje: `color:<id>:<skin>`
  ...CHAR_COLOR_LIST.filter((c) => c.id !== 'classic').flatMap((c) => COLOR_SKINS.map((sk) => charColorItem(c.id, sk))),
]);

const V1_STYLE: Record<string, StyleId> = { Clásico: 'classic' };

type Raw = Record<string, unknown>;
const num = (v: unknown, def: number) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const str = (v: unknown, def: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 16) : def);

/** `starter` = personaje de un jugador NUEVO (sin partida guardada); las partidas guardadas conservan el suyo. */
export function migratePlayer(raw: unknown, starter: StarterSkin = 'nxo'): PlayerState {
  if (!raw || typeof raw !== 'object') return newPlayer(starter);
  const s = newPlayer();
  const r = raw as Raw;
  // v3 = v2 + ruletas diarias · v4 = v3 + pase de batalla: mismo formato para el resto de campos
  // v5 = Ranked + premio diario · v6 = giros bonus del pase · v7 = Rayos y atributos Zona
  const version = typeof r.version === 'number' ? r.version : 0;
  const isV2 = version >= 2 && version <= 7;
  if (version >= 3 && version <= 7) s.wheel = sanitizeWheel(r.wheel);
  s.bp = sanitizeBattlePass(version >= 4 && version <= 7 ? r.bp : undefined);
  if (version >= 5 && version <= 7) {
    s.ranked = sanitizeRanked(r.ranked);
    s.login = sanitizeLogin(r.login);
  }
  if (version >= 7) s.zone = sanitizeZoneProgress(r.zone);
  // MAESTRÍAS por personaje (domain/characterPassives.ts): solo personajes con pasiva y puntos válidos
  const mastery = sanitizeMastery(r.mastery);
  if (mastery) s.mastery = mastery;
  const masteryPending = sanitizeMasteryPending(r.masteryPending, mastery);
  if (masteryPending) s.masteryPending = masteryPending;
  const masteryAdBonus = sanitizeMasteryPending(r.masteryAdBonus, mastery); // (03-12-2026) mismos límites: niveles alcanzados
  if (masteryAdBonus) s.masteryAdBonus = masteryAdBonus;
  const defEvo = sanitizeDefEvo(r.defEvo, isDefensivePower); // (15-12-2026) EVOLUCIÓN DEL DEFENSIVO (domain/defensiveEvolution.ts)
  if (defEvo) s.defEvo = defEvo;
  // tutorial por nivel: solo ids de avisos que existen
  if (Array.isArray(r.tutorial)) s.tutorial = [...new Set(r.tutorial.filter(isTutorialId))];
  if (r.onboarded === true) s.onboarded = true; // (24-11-2026) pantalla de inicio ya hecha
  { const acc = parseAccount(r.account); if (acc) s.account = acc; } // (27-11-2026) cuenta vinculada (si no, invitado)
  const risk = sanitizeRisk(r.riskMode); // MODO RIESGO x2 (domain/riskMode.ts)
  if (risk) s.riskMode = risk;
  const c2 = sanitizeCoins2v2(r.coins2v2); // MONEDAS 2v2 (domain/coins2v2.ts)
  if (c2) s.coins2v2 = c2;
  const l2 = sanitizeLeague2v2(r.league2v2); // LIGA 2v2 (domain/league2v2.ts)
  if (l2) s.league2v2 = l2;
  // (09-12-2026, usuario) MASCOTAS desbloqueadas: solo `true` (guardado) o recién alcanzada la LIGA PLATA (1v1 o 2v2, con las ligas ya saneadas)
  if (r.petsUnlocked === true || petsLeagueReached(s)) s.petsUnlocked = true;
  const chest = sanitizeChest(r.chest); // cofre evolutivo de la ruleta (domain/chest.ts)
  if (chest) s.chest = chest;
  const earned = sanitizeEarned(r.earned); // (cambio 821) lo ganado por origen (domain/earnings.ts)
  if (earned) s.earned = earned;
  const stats = sanitizeStats(r.stats); // (cambio 824) estadísticas contra bots (domain/matchStats.ts)
  if (stats) s.stats = stats;
  const paid = sanitizePaidMatches(r.paidMatches); // (cambio 835)
  if (paid.length) s.paidMatches = paid;
  const online = sanitizeStatsOnline(r.statsOnline); // (cambio 837)
  if (online) s.statsOnline = online;
  if (typeof r.giftDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.giftDay)) s.giftDay = r.giftDay; // regalo gratis de la Tienda
  // cambio de ofertas de la Tienda (domain/shopRotation.ts)
  const sr = r.shopReroll as { week?: unknown; kinds?: unknown } | undefined;
  if (sr && typeof sr.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sr.week) && Array.isArray(sr.kinds)) {
    const okKinds = ['skin', 'charge', 'inferno', 'smash', 'defensive', 'zone'];
    s.shopReroll = { week: sr.week, kinds: sr.kinds.filter((k): k is ItemKind => typeof k === 'string' && okKinds.includes(k)) };
  }

  s.name = str(r.name, s.name);
  s.level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(num(r.level, 1))));
  s.xp = Math.max(0, Math.floor(num(r.xp, 0)));
  bpBackfillInPlace(s); // (29-11-2026, usuario) el pase con la EXP de los niveles ya ganados

  if (isV2) {
    s.coins = Math.max(0, Math.floor(num(r.coins, s.coins)));
    s.gems = Math.max(0, Math.floor(num(r.gems, 0)));
    // (12-11-2026) el especial ESTRELLA pasó a llamarse LUZ: se conserva lo comprado y lo equipado
    // (09-12-2026, usuario) los emotes comunes ya no son compartidos: el `emote:<id>` de antes pasa a ser el del personaje equipado
    const legacySkin = ((r.equipped && typeof r.equipped === 'object') ? (r.equipped as Raw).skin : undefined);
    const renamed = Array.isArray(r.owned) ? r.owned.map((x: unknown) => {
      if (x === 'emote:shades' || x === 'emote:treasure') return LEGACY_LEGENDARY_EMOTE_ITEMS[x];
      const common = legacyCommonEmoteItem(x, legacySkin);
      if (common) return common;
      return x === 'smash:star' ? 'smash:light' : x;
    }) : [];
    const owned = renamed.filter((x): x is ItemId => typeof x === 'string' && KNOWN_ITEMS.has(x));
    s.owned = [...new Set<ItemId>([...STARTER_ITEMS, ...owned])];
  }
  // premios del pase ya reclamados que hoy son cosméticos (la tabla cambió): se entregan
  bpGrantClaimedItemsInPlace(s);
  // (05-12-2026) maestría 10 ya cobrada: su estilo DORADO (antes solo NXO; ahora cada personaje con estilos de color)
  for (const [skin, points] of Object.entries(mastery ?? {})) {
    const item = masteryStyleItem(skin);
    if (item && points === MASTERY_MAX_POINTS && !masteryPending?.[skin]?.includes(MASTERY_STYLE.level) &&
      !charColorOwned(s.owned, MASTERY_STYLE.color, skin)) s.owned.push(item);
  }

  // equipamiento: v2 en `equipped`, v1 en la raíz (skin, style, abilities)
  const eq = (isV2 ? r.equipped : r) as Raw | undefined;
  if (eq && typeof eq === 'object') {
    const skin = eq.skin;
    if (typeof skin === 'string' && s.owned.includes(`skin:${skin}` as ItemId)) s.equipped.skin = skin as PlayerState['equipped']['skin'];
    // (24-11-2026) perfiles de antes (NXO era de todos): el personaje con el que juega queda como suyo
    if (!s.owned.includes(`skin:${s.equipped.skin}` as ItemId)) s.owned.push(`skin:${s.equipped.skin}` as ItemId);
    const emotes = sanitizeEmoteLoadouts(eq.emotes, s.owned);
    if (emotes) {
      s.equipped.emotes = emotes;
      const defaults = CATALOG.find(({ id }) => id === eq.emoteDefaultsFrom && emotes[id])
        ?? CATALOG.find(({ id }) => id === s.equipped.skin && emotes[id])
        ?? CATALOG.find(({ id }) => emotes[id]);
      if (defaults) s.equipped.emoteDefaultsFrom = defaults.id;
    }
    const style = typeof eq.style === 'string' ? (V1_STYLE[eq.style] ?? eq.style) : undefined;
    if (style && s.owned.includes(`style:${style}` as ItemId)) s.equipped.style = style as StyleId;
    const ab = eq.abilities;
    if (Array.isArray(ab) && ab.length === 2 && ab[0] !== ab[1] && ab.every((a) => typeof a === 'string' && s.owned.includes(itemId.ability(a as never))))
      s.equipped.abilities = [ab[0], ab[1]];
    // poder del INFERNO elegido (opcional: sin él, cada personaje usa el suyo)
    // perfiles anteriores (cuando eran gratis): el poder que ya usaban se conserva como comprado
    // efecto de carga elegido: solo si lo tiene (clásico, el de su personaje o comprado)
    if (isChargeFx(eq.charge) && chargeFxOwned(s.owned, eq.charge, s.equipped.skin)) s.equipped.charge = eq.charge;
    // poder del ESPECIAL (SMASH) elegido: solo si lo tiene
    const smashId = eq.smash === 'star' ? 'light' : eq.smash;
    if (isSmashPower(smashId) && smashOwned(s.owned, smashId)) s.equipped.smash = smashId;
    // estilo de color del personaje: solo si lo tiene (el clásico es de todos)
    // (19-11-2026) por personaje: se conserva si lo tiene para alguno (en pantalla, getProfile pone el clásico en los personajes sin ese color)
    if (isCharColor(eq.color) && COLOR_SKINS.some((sk) => charColorOwned(s.owned, eq.color as CharColorId, sk))) s.equipped.color = eq.color;
    // poder del defensivo elegido: solo si lo tiene (el DASH es de todos)
    if (isDefensivePower(eq.defensive) && defensiveOwned(s.owned, eq.defensive)) s.equipped.defensive = eq.defensive;
    // estilo de ZONA: solo si lo tiene
    if (typeof eq.zone === 'string' && ['fire', 'shadow', 'ice', 'toxic', 'divine'].includes(eq.zone) && s.owned.includes(`zone:${eq.zone}` as ItemId)) s.equipped.zone = eq.zone as NonNullable<typeof s.equipped.zone>;
    // (la mascota equipada se conserva: equipMascota ya exige las MASCOTAS desbloqueadas; así el modo desarrollo no pierde la suya al recargar)
    if (eq.mascota === 'perro' || eq.mascota === 'flaca' || eq.mascota === 'gorda' || eq.mascota === 'oddie') s.equipped.mascota = eq.mascota;
    // marco del perfil: id de liga válido (si está desbloqueado lo decide profileFrames.equippedFrame al mostrarlo)
    if (isFrameId(eq.frame)) s.equipped.frame = eq.frame;
    if (isFrameId(eq.frame2v2)) s.equipped.frame2v2 = eq.frame2v2; // marco 2v2 (se muestra solo si la liga 2v2 ya se alcanzó)
    // (24-11-2026, usuario) solo si la tiene (DEFAULT es de todos); antes se regalaba la que ya usaba y FUEGO era de todos
    if (isInfernoPower(eq.inferno) && infernoOwned(s.owned, eq.inferno, s.equipped.skin)) s.equipped.inferno = eq.inferno;
  }
  return s;
}
