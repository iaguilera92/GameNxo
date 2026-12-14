/**
 * ROTACIÓN DE LA TIENDA (datos puros, sin Phaser). Decidido con el usuario (15-11-2026):
 *   - CARGANDO GOLPE, ESPECIAL y DEFENSIVO: se ven 3 a la vez y cambian cada 12 h.
 *   - ULTI: se ven 3 a la vez y cambian cada 24 h.
 *   - ZONA: se ven 2 a la vez y cambian cada 24 h.
 *   - EFECTO PELOTA no rota: están todos (en la Tienda se desliza hacia la derecha).
 *   - Si hay 3 o menos de una categoría, se muestran los que haya y no hay nada que cambiar.
 *
 * Es igual para todos los jugadores y no depende de nada que guarde el cliente: sale del reloj. Las ventanas parten del mismo reinicio
 * que la ruleta y el regalo (23:59 hora de Chile, domain/dailyWheel.ts): la de 24 h es el ciclo entero; las de 12 h, sus dos mitades.
 * Cada categoría tiene su propio orden fijo (mezcla con semilla) y cada ventana avanza de 3 en 3 sobre ese orden, así que cada cambio
 * muestra otros (con 6 o más, ninguno repetido; con 4 o 5, los menos posibles) y con el tiempo salen todos.
 *
 * Quien cobre (el servidor, más adelante) usa `purchaseOffered`: rechaza con 'not_in_shop' lo que ya no está en la Tienda.
 */
import { cycleIdAt, msToNextReset } from './dailyWheel';
import { type OpResult, purchase } from './operations';
import { type ItemId, type ItemKind, type PlayerState, clonePlayer } from './player';
import { weekIdAt } from './ranked';
import { SHOP_ITEMS, type ShopItem, TUTORIAL_DEFENSIVES, TUTORIAL_SHOP_UNTIL, priceFor, shopItem } from './shopCatalog';

/** cuántos se ven a la vez en una categoría con rotación */
export const ROTATION_SHOW = 3;
/** REBAJA de la Tienda (%): ULTI y ZONA, una por ventana; EFECTO PELOTA, los épicos (STYLE_OFFERS). Nunca un legendario (`discountable`). */
export const OFFER_DISCOUNT = 30;
/** cuántos EFECTO PELOTA épicos salen rebajados a la vez (no rotan) */
export const STYLE_OFFERS = 2;

/**
 * (09-12-2026, usuario) ¿Puede salir con la REBAJA? Los legendarios NUNCA. ULTI: cualquiera que no sea legendaria; ZONA y EFECTO PELOTA:
 * las épicas; las demás categorías no tienen rebaja. En la BD es `items.admite_descuento` (tools/gen-supabase-sql.mjs).
 */
export function discountable(item: ShopItem): boolean {
  if (item.rarity === 'legendaria' || item.rarity === 'apocalipsis') return false;
  if (item.kind === 'inferno') return true;
  return (item.kind === 'zone' || item.kind === 'style') && item.rarity === 'epica';
}

/**
 * (09-12-2026, usuario) Precio en PESOS de una oferta: el −30 % bajado al precio terminado en 90 (como todos los de la Tienda), porque con
 * dinero real cada precio es un producto aparte en Google Play y App Store (`<id>_oferta` en la BD): $1.490 → $990, $1.990 → $1.390,
 * $2.490 → $1.690, $2.790 → $1.890. Hacia abajo: nunca cobra más que la rebaja que se anuncia.
 */
export function offerClp(clp: number): number {
  const exact = Math.round(clp * ((100 - OFFER_DISCOUNT) / 100));
  return Math.max(90, Math.floor((exact + 10) / 100) * 100 - 10);
}

export type ShopOffer = ShopItem & { discount?: { percent: number; originalPrice: number; originalClp: number } };
/** Categorías con rotación: frecuencia, espacios visibles, contador y oferta fija opcional. */
export const ROTATION: Partial<Record<ItemKind, { hours: 12 | 24; show?: number; alwaysTimer?: boolean; fixed?: ItemId }>> = {
  // PERSONAJES: dos espacios cambian juntos cada 24 h, sin repetir los de la ventana anterior.
  skin: { hours: 24, show: 2, alwaysTimer: true },
  charge: { hours: 12, alwaysTimer: true }, // (21-11-2026, usuario) con contador en el titulo como la ULTI (hoy solo hay 3, se ven todas)
  // Kraken ocupa un espacio fijo y los otros dos poderes siguen rotando.
  smash: { hours: 12, fixed: 'smash:kraken' },
  defensive: { hours: 12 },
  inferno: { hours: 24 },
  zone: { hours: 24, show: 2, alwaysTimer: true },
};

const HOUR = 3600_000;

/** Ventana actual de una rotación: su número (sube de uno en uno) y cuántos ms faltan para que cambie. */
export function rotationWindow(now: number, hours: 12 | 24): { id: number; nextMs: number } {
  const next = msToNextReset(now);
  const [y, m, d] = cycleIdAt(now).split('-').map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 86400_000);
  if (hours === 24) return { id: day, nextMs: next };
  const second = next <= 12 * HOUR; // segunda mitad del ciclo: las últimas 12 h antes del reinicio
  return { id: day * 2 + (second ? 1 : 0), nextMs: second ? next : next - 12 * HOUR };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Aleatorio con semilla (mulberry32): el mismo orden para todos los jugadores. */
function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ítems a la venta de una categoría (los "próximamente" no entran en la rotación), en el orden del catálogo. */
function pool(kind: ItemKind): ShopItem[] {
  // (13-12-2026, usuario) lo de rareza APOCALIPSIS no rota: sale solo su día de la semana (apocalipsisOffer)
  return SHOP_ITEMS.filter((i) => i.kind === kind && i.available && !i.petOnly && i.rarity !== 'apocalipsis'); // (usuario) los poderes de mascota solo se venden en MASCOTAS
}

/** Orden fijo de la rotación de una categoría (mezcla con semilla del nombre de la categoría, sobre los ids ordenados). */
function rotationOrder(kind: ItemKind, items: ShopItem[]): ShopItem[] {
  const list = [...items].sort((a, b) => (a.id < b.id ? -1 : 1));
  const rnd = seeded(hash(`shop:${kind}`));
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const RARITY_ORDER = ['default', 'especial', 'epica', 'legendaria', 'apocalipsis'];

/**
 * (13-12-2026, usuario) APOCALIPSIS: cada semana (de lunes a domingo, la de la liga) se sortea UN día y solo ese día sale a la venta.
 * Determinista con la semana como semilla: el mismo día para todos y el mismo en la app y en el servidor (no va en RANDOM_OPS, que es para
 * lo que el servidor sortea por jugador). Devuelve 0..6 = días desde el lunes.
 */
export function apocalipsisDayOfWeek(week: string): number {
  return Math.floor(seeded(hash(`apocalipsis:${week}`))() * 7);
}
/** ¿Hoy (ciclo de la Tienda, que cambia a las 23:59 de Chile) es el día APOCALIPSIS de esta semana? */
export function isApocalipsisDay(now: number): boolean {
  const week = weekIdAt(now);
  const [y, m, d] = cycleIdAt(now).split('-').map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 86400_000);
  const monday = Math.round(Date.parse(`${week}T00:00:00Z`) / 86400_000);
  return (((day - monday) % 7) + 7) % 7 === apocalipsisDayOfWeek(week);
}
/** Días que faltan para el próximo día APOCALIPSIS (0 = hoy). */
export function apocalipsisInDays(now: number): number {
  for (let d = 0; d < 14; d++) if (isApocalipsisDay(now + d * 86400_000)) return d;
  return 7;
}
/** El ítem APOCALIPSIS a la venta hoy: solo su día y si no lo tienes (salvo lo comprado en esta ventana); undefined los demás días. */
function apocalipsisOffer(now: number, s?: RerollView): ShopItem | undefined {
  if (!isApocalipsisDay(now)) return undefined;
  const it = SHOP_ITEMS.find((i) => i.kind === 'inferno' && i.available && i.rarity === 'apocalipsis');
  if (!it || (s?.owned?.includes(it.id) && !s.keep?.includes(it.id))) return undefined;
  return it;
}

/** Ofertas visibles ahora. Una oferta fija ocupa uno de los espacios de la categoría. */
export function shopOffers(kind: ItemKind, now: number, s?: RerollView): ShopOffer[] {
  // (26-11-2026, usuario) tutorial: hasta el nivel 5 los DEFENSIVOS son solo Destello, Sombra y Patinaje; hasta el 19, a su precio de tutorial
  const lv = s?.level;
  const priced = (list: ShopItem[]) => (lv === undefined ? list : list.map((it) => ({ ...it, price: priceFor(it, lv, s?.owned) })));
  if (kind === 'defensive' && lv !== undefined && lv <= TUTORIAL_SHOP_UNTIL) {
    return priced(TUTORIAL_DEFENSIVES.map((id) => shopItem(id)).filter((it): it is ShopItem => !!it));
  }
  const offers = priced(shopOffersRaw(kind, now, s));
  if (kind === 'style') {
    const epics = new Set(offers.filter(discountable).slice(0, STYLE_OFFERS));
    return offers.map((item) => epics.has(item) ? discounted(item) : item);
  }
  if (kind !== 'inferno' && kind !== 'zone') return offers;

  const eligible = (item: ShopItem) => discountable(item) && (!s?.owned?.includes(item.id) || s.keep?.includes(item.id));
  let index = offers.findIndex(eligible);
  let offer = offers[index];
  if (!offer) {
    // Reserva un espacio para la rebaja si la selección quedó llena de legendarias o poderes ya comprados.
    const replacement = pool(kind).find(eligible);
    if (!replacement || !offers.length) return offers;
    index = offers.length - 1;
    offer = replacement;
  }
  return offers.map((item, i) => i === index ? discounted(offer) : item);
}

function discounted(offer: ShopItem): ShopOffer {
  const multiplier = (100 - OFFER_DISCOUNT) / 100;
  return {
    ...offer,
    price: Math.round(offer.price * multiplier),
    clp: offerClp(offer.clp),
    discount: { percent: OFFER_DISCOUNT, originalPrice: offer.price, originalClp: offer.clp },
  };
}
function shopOffersRaw(kind: ItemKind, now: number, s?: RerollView): ShopItem[] {
  const show = ROTATION[kind]?.show ?? ROTATION_SHOW;
  if (kind === 'inferno') {
    // (13-12-2026, usuario) su día de la semana, la ULTI APOCALIPSIS se vende ADEMÁS de las que rotan (la Tienda la muestra en su
    // tarjeta propia, que se ve todos los días; solo ese día se puede comprar)
    const apoc = apocalipsisOffer(now, s);
    if (apoc) return [...rotatingOffers(kind, now, s, show), apoc];
  }
  return rotatingOffers(kind, now, s, show);
}
/** Lo que rota de una categoría: show espacios (sin APOCALIPSIS). */
function rotatingOffers(kind: ItemKind, now: number, s: RerollView | undefined, show: number): ShopItem[] {
  const rot = ROTATION[kind];
  const items = pool(kind);
  const byRarity = (list: ShopItem[]) => kind === 'charge'
    ? list.sort((a, b) => RARITY_ORDER.indexOf(a.rarity ?? 'default') - RARITY_ORDER.indexOf(b.rarity ?? 'default') || a.name.localeCompare(b.name, 'es'))
    : list;
  if (!rot || items.length <= show) return byRarity(items);
  const fixed = items.find((item) => item.id === rot.fixed);
  const slots = fixed ? show - 1 : show;
  const order = rotationOrder(kind, fixed ? items.filter((item) => item !== fixed) : items);
  const w = rotationWindow(now, rot.hours);
  // (21-11-2026, usuario) con el CAMBIO pagado de esta semana se salta a la siguiente ventana: salen otros ítems
  const start = ((w.id + rerollShift(s, kind, now)) * slots) % order.length;
  const offers = Array.from({ length: slots }, (_, i) => order[(start + i) % order.length]);
  // (26-11-2026, usuario) lo que ya tienes (salvo lo comprado en esta ventana) se cambia por el siguiente que no tengas
  const owned = s?.owned;
  if (owned?.length) {
    const used = new Set(offers.map((o) => o.id));
    let j = start + slots;
    offers.forEach((o, k) => {
      if (!owned.includes(o.id) || s?.keep?.includes(o.id)) return;
      for (let t = 0; t < order.length; t++) {
        const c = order[(j + t) % order.length];
        if (used.has(c.id) || owned.includes(c.id)) continue;
        offers[k] = c;
        used.add(c.id);
        j += t + 1;
        return;
      }
    });
  }
  return byRarity(fixed ? [fixed, ...offers] : offers);
}

/** ms para que cambie lo que muestra una categoría; null si no rota o no hay otros que mostrar. */
export function offersChangeIn(kind: ItemKind, now: number): number | null {
  const rot = ROTATION[kind];
  if (!rot || (pool(kind).length <= (rot.show ?? ROTATION_SHOW) && !rot.alwaysTimer)) return null;
  return rotationWindow(now, rot.hours).nextMs;
}

/** ¿Está este ítem a la venta ahora? (lo que no rota, siempre; lo que rota, solo si está en la ventana actual). */
export function isOnSale(id: ItemId, now: number, s?: RerollView): boolean {
  const it = shopItem(id);
  if (!it) return false;
  if (!ROTATION[it.kind]) return true;
  return shopOffers(it.kind, now, s).some((o) => o.id === id);
}

/** Compra solo lo que la Tienda muestra ahora (rechaza 'not_in_shop' lo demás). El resto de las reglas, en operations.purchase. */
export function purchaseOffered(s: PlayerState, id: ItemId, now: number = Date.now(), quote?: { price: number; keep?: readonly ItemId[] }): OpResult {
  const item = shopItem(id);
  if (!item) return { ok: false, error: 'not_in_shop' };
  const offer = shopOffers(item.kind, now, { ...s, keep: quote?.keep }).find((o) => o.id === id);
  if (ROTATION[item.kind] && !offer) return { ok: false, error: 'not_in_shop' };
  const price = priceFor(offer ?? item, s.level, s.owned);
  if (quote && price !== quote.price) return { ok: false, error: 'price_changed' };
  return purchase(s, id, price);
}

// ================================================================ CAMBIO de ofertas (21-11-2026, usuario)
/**
 * Al tocar el reloj de una categoría se puede CAMBIAR sus ofertas pagando dinero virtual: una vez por categoría y semana (se reinicia el
 * LUNES, como la liga) y trae otros ítems (salta a la siguiente ventana de la rotación hasta el lunes). Solo tiene sentido si la
 * categoría tiene más ítems de los que muestra (hoy: ULTI, ESPECIAL y DEFENSIVO); si no, no cobra nada.
 */
export const REROLL_PRICE = 100;
/** lo que mira la rotación del estado del jugador (basta con esto) */
/** (26-11-2026, usuario) `owned` / `keep`: lo que ya tienes deja de salir en las ventanas siguientes (lo comprado en ESTA ventana, `keep`, sigue como COMPRADO) */
export type RerollView = { shopReroll?: { week: string; kinds: ItemKind[] }; level?: number; owned?: readonly ItemId[]; keep?: readonly ItemId[] };
/** ¿Ya se cambió esta categoría esta semana? */
export function rerolledThisWeek(s: RerollView | undefined, kind: ItemKind, now: number): boolean {
  return !!s?.shopReroll && s.shopReroll.week === weekIdAt(now) && s.shopReroll.kinds.includes(kind);
}
/** cuántas ventanas se adelanta la categoría: 1 si se cambió esta semana, 0 si no */
export function rerollShift(s: RerollView | undefined, kind: ItemKind, now: number): number {
  return rerolledThisWeek(s, kind, now) ? 1 : 0;
}
/** ¿Hay otros ítems que mostrar en esta categoría? (más ítems de los que se ven a la vez) */
export function canReroll(kind: ItemKind): boolean {
  const rot = ROTATION[kind];
  return !!rot && pool(kind).length > (rot.show ?? ROTATION_SHOW);
}
/** Cambia las ofertas de una categoría: cobra REROLL_PRICE de dinero y anota el cambio de la semana. */
export function rerollShop(s: PlayerState, kind: ItemKind, now: number = Date.now()): OpResult {
  if (!canReroll(kind)) return { ok: false, error: 'nothing_to_change' };
  if (rerolledThisWeek(s, kind, now)) return { ok: false, error: 'already_rerolled' };
  if (s.gems < REROLL_PRICE) return { ok: false, error: 'not_enough_cash' };
  const week = weekIdAt(now);
  const n = clonePlayer(s);
  n.gems -= REROLL_PRICE;
  const same = n.shopReroll && n.shopReroll.week === week ? n.shopReroll.kinds : []; // de otra semana: se empieza de cero (el lunes se reinicia)
  n.shopReroll = { week, kinds: [...same, kind] };
  return { ok: true, state: n };
}
