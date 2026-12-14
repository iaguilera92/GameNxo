. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"

Ed 'src\domain\shopCatalog.ts' { param($s)
  $s = Sub $s "export type ItemRarity = 'default' | 'especial' | 'epica' | 'legendaria';" "export type ItemRarity = 'default' | 'especial' | 'epica' | 'legendaria' | 'apocalipsis'; // (13-12-2026, usuario) APOCALIPSIS: por encima de LEGENDARIA"
  $s = Sub $s "epica: 'ÉPICA', legendaria: 'LEGENDARIA' };" "epica: 'ÉPICA', legendaria: 'LEGENDARIA', apocalipsis: 'APOCALIPSIS' };"
  $s = Sub $s "  { id: 'inferno:helicopter', kind: 'inferno', name: 'Tornado', price: 130, clp: 2990, minLevel: 1, available: true },
" "  { id: 'inferno:helicopter', kind: 'inferno', name: 'Tornado', price: 130, clp: 2990, minLevel: 1, available: true },
  // (13-12-2026, usuario) ULTI APOCALIPSIS: rareza APOCALIPSIS (APOCALIPSIS_PRICE, más abajo). Solo sale en la Tienda UN día por semana (shopRotation.ts)
  { id: 'inferno:apocalipsis', kind: 'inferno', name: 'Apocalipsis', price: 12000, clp: 199990, minLevel: 1, available: true },
"
  $s = Sub $s "export const LEGENDARY_PRICE = { clp: 59990, price: 3500 } as const;" "export const LEGENDARY_PRICE = { clp: 59990, price: 3500 } as const;
/**
 * (13-12-2026, usuario) PRECIO DE TODO APOCALIPSIS: `$199.990 CLP. Su dinero virtual (12.000: la proporción del legendario, 3.500 × 199.990 / 59.990)
 * queda de referencia. Nunca rebaja, regalo, Pase ni ruleta.
 */
export const APOCALIPSIS_PRICE = { clp: 199990, price: 12000 } as const;"
  $s = Sub $s "  inferno: { especial: 80, epica: EPIC_PRICE, legendaria: LEGENDARY_PRICE.price }," "  inferno: { especial: 80, epica: EPIC_PRICE, legendaria: LEGENDARY_PRICE.price, apocalipsis: APOCALIPSIS_PRICE.price },"
  $s = Sub $s "const legend = it.rarity === 'legendaria' ? { ...free, ...LEGENDARY_PRICE } :" "const legend = it.rarity === 'apocalipsis' ? { ...free, ...APOCALIPSIS_PRICE } : it.rarity === 'legendaria' ? { ...free, ...LEGENDARY_PRICE } :"
  $s = Sub $s "    const rarity = isInfernoPower(power) && isLegendaryInferno(power) ? 'legendaria' :" "    const rarity = power === 'apocalipsis' ? 'apocalipsis' : isInfernoPower(power) && isLegendaryInferno(power) ? 'legendaria' :"
  $s
}

Ed 'src\domain\shopRotation.ts' { param($s)
  $s = Sub $s "  if (item.rarity === 'legendaria') return false;" "  if (item.rarity === 'legendaria' || item.rarity === 'apocalipsis') return false;"
  $s = Sub $s "  return SHOP_ITEMS.filter((i) => i.kind === kind && i.available && !i.petOnly); // (usuario) los poderes de mascota solo se venden en MASCOTAS" "  // (13-12-2026, usuario) lo de rareza APOCALIPSIS no rota: sale solo su día de la semana (apocalipsisOffer)
  return SHOP_ITEMS.filter((i) => i.kind === kind && i.available && !i.petOnly && i.rarity !== 'apocalipsis'); // (usuario) los poderes de mascota solo se venden en MASCOTAS"
  $s = Sub $s "function shopOffersRaw(kind: ItemKind, now: number, s?: RerollView): ShopItem[] {
  const rot = ROTATION[kind];
  const items = pool(kind);
  const show = rot?.show ?? ROTATION_SHOW;
  const byRarity = (list: ShopItem[]) => kind === 'charge'
    ? list.sort((a, b) => ['default', 'especial', 'epica', 'legendaria'].indexOf(a.rarity ?? 'default') - ['default', 'especial', 'epica', 'legendaria'].indexOf(b.rarity ?? 'default') || a.name.localeCompare(b.name, 'es'))
    : list;" "function shopOffersRaw(kind: ItemKind, now: number, s?: RerollView): ShopItem[] {
  const show = ROTATION[kind]?.show ?? ROTATION_SHOW;
  if (kind === 'inferno') {
    // (13-12-2026, usuario) su día de la semana, la ULTI APOCALIPSIS ocupa el primer espacio de las ULTIS (si no la tienes)
    const apoc = apocalipsisOffer(now, s);
    if (apoc) return [apoc, ...rotatingOffers(kind, now, s, show - 1)];
  }
  return rotatingOffers(kind, now, s, show);
}
/** Lo que rota de una categoría: `show` espacios (sin APOCALIPSIS). */
function rotatingOffers(kind: ItemKind, now: number, s: RerollView | undefined, show: number): ShopItem[] {
  const rot = ROTATION[kind];
  const items = pool(kind);
  const byRarity = (list: ShopItem[]) => kind === 'charge'
    ? list.sort((a, b) => RARITY_ORDER.indexOf(a.rarity ?? 'default') - RARITY_ORDER.indexOf(b.rarity ?? 'default') || a.name.localeCompare(b.name, 'es'))
    : list;"
  $s = Sub $s "/** Ofertas visibles ahora. Una oferta fija ocupa uno de los espacios de la categoría. */" "const RARITY_ORDER = ['default', 'especial', 'epica', 'legendaria', 'apocalipsis'];

/**
 * (13-12-2026, usuario) APOCALIPSIS: cada semana (de lunes a domingo, la de la liga) se sortea UN día y solo ese día sale a la venta.
 * Determinista con la semana como semilla: el mismo día para todos y el mismo en la app y en el servidor (no va en RANDOM_OPS, que es para
 * lo que el servidor sortea por jugador). Devuelve 0..6 = días desde el lunes.
 */
export function apocalipsisDayOfWeek(week: string): number {
  return Math.floor(seeded(hash(``apocalipsis:`${week}``))() * 7);
}
/** ¿Hoy (ciclo de la Tienda, que cambia a las 23:59 de Chile) es el día APOCALIPSIS de esta semana? */
export function isApocalipsisDay(now: number): boolean {
  const week = weekIdAt(now);
  const [y, m, d] = cycleIdAt(now).split('-').map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 86400_000);
  const monday = Math.round(Date.parse(``$`{week}T00:00:00Z``) / 86400_000);
  return (((day - monday) % 7) + 7) % 7 === apocalipsisDayOfWeek(week);
}
/** El ítem APOCALIPSIS a la venta hoy: solo su día y si no lo tienes (salvo lo comprado en esta ventana); undefined los demás días. */
function apocalipsisOffer(now: number, s?: RerollView): ShopItem | undefined {
  if (!isApocalipsisDay(now)) return undefined;
  const it = SHOP_ITEMS.find((i) => i.kind === 'inferno' && i.available && i.rarity === 'apocalipsis');
  if (!it || (s?.owned?.includes(it.id) && !s.keep?.includes(it.id))) return undefined;
  return it;
}

/** Ofertas visibles ahora. Una oferta fija ocupa uno de los espacios de la categoría. */"
  $s
}
Ed 'src\domain\battlePass.ts' { param($s) Sub $s "i.kind === cat && i.rarity !== 'legendaria' && !i.petOnly" "i.kind === cat && i.rarity !== 'legendaria' && i.rarity !== 'apocalipsis' && !i.petOnly" }
"ok"
