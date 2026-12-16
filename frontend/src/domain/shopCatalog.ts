/**
 * Catálogo de la tienda (datos puros). Mañana puede venir del servidor con la misma forma.
 * Los datos de juego de cada habilidad (cooldown, color…) siguen en logic/Abilities.ts.
 *
 * Todo lo que existe en el juego se puede conseguir aquí, con DINERO virtual (billetes, PlayerState.gems) o con dinero
 * real (CLP). Lo único que NO se vende son los atributos de ZONA: se mejoran solo con Rayos (Ranked).
 * El cobro en CLP necesita la integración de pagos (Google Play / App Store): hasta entonces solo se muestra el precio.
 */
import type { ItemId, ItemKind, MascotaId } from './player';
import { isInfernoPower, isLegendaryInferno } from './infernoPowers';
import { passiveOf } from './characterPassives';

/**
 * RAREZAS (decididas con el usuario el 14-11-2026): normal · especial · epica · legendaria. Clasificadas hoy: todas las ULTIS, todos los
 * poderes del ESPECIAL y todos los del DEFENSIVO son especiales, salvo el DESTELLO (normal); el DASH y el FUEGO vienen gratis y no están en
 * el catálogo. CARGANDO GOLPE: Fuego normal; Energía, Hielo, Rayo y Viento especiales; Glitch, Tulipán, Sombra y Luz épicos; Tiempo legendario. EFECTOS DE PELOTA: Brasas, Hielo, Neón y Humo especiales; Tulipanes y
 * Corazones épicas; Estrellas y Arcoíris legendarias; los estilos de color de siempre (Rojo, Verde, Oro, Rosado) normales (15-11-2026).
 * REGLA: cada habilidad o poder NUEVO se crea preguntando antes al usuario qué rareza tiene.
 */
// (24-11-2026, usuario) rarezas: DEFAULT (lo inicial de todos) · especial · épica · legendaria. La rareza 'normal' ya no existe: lo que era normal pasó a especial
export type ItemRarity = 'default' | 'especial' | 'epica' | 'legendaria' | 'apocalipsis'; // (13-12-2026, usuario) APOCALIPSIS: por encima de LEGENDARIA
/** (13-12-2026) LEGENDARIA o APOCALIPSIS: lo más alto (solo dinero real, nunca rebaja, regalo, Pase ni ruleta; trato dorado en la interfaz) */
export const isTopRarity = (r?: ItemRarity | null): boolean => r === 'legendaria' || r === 'apocalipsis';
export const RARITY_LABEL: Record<ItemRarity, string> = { default: 'DEFAULT', especial: 'ESPECIAL', epica: 'ÉPICA', legendaria: 'LEGENDARIA', apocalipsis: 'APOCALIPSIS' };

export interface ShopItem {
  id: ItemId;
  kind: ItemKind;
  name: string;
  /** precio en DINERO virtual (billetes, PlayerState.gems): las monedas son competitivas y no se usan en la Tienda */
  price: number;
  /** precio en dinero real (pesos chilenos, IVA incluido) */
  clp: number;
  /** nivel mínimo para comprar */
  minLevel: number;
  /** false = visible pero aún no se puede comprar */
  available: boolean;
  /** rareza del ítem (ausente = aún sin clasificar) */
  rarity?: ItemRarity;
  /** true = solo se compra con DINERO REAL (CLP): con dinero virtual purchase lo rechaza (`real_money_only`) */
  realMoneyOnly?: boolean;
  /** (usuario) poder de MASCOTA: solo se vende en MASCOTAS (no entra en la rotación de la Tienda ni en el Pase) */
  petOnly?: boolean;
}

/** (21-11-2026, usuario) PERSONAJES de la Tienda: $6.990 CLP cada uno y también con dinero virtual. El virtual es PROVISIONAL (~3 semanas jugando): se cambia solo aquí. */
// (16-12-2026, usuario) virtual 1000 -> 200: que en ~1 semana se pueda desbloquear un personaje jugando
export const CHARACTER_PRICE = { clp: 5490, price: 200 } as const; // (16-12-2026, usuario) $6.990 -> $5.490: no más caro que 200 de dinero en paquetes ($5.960)

const BASE_ITEMS: ShopItem[] = [
  { id: 'skin:flo', kind: 'skin', name: 'Flo', ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: 'skin:zac', kind: 'skin', name: 'Zac', ...CHARACTER_PRICE, minLevel: 1, available: true },
  // personajes (rareza sin clasificar: preguntar al usuario)
  { id: 'skin:mai', kind: 'skin', name: 'Mai', ...CHARACTER_PRICE, minLevel: 1, available: false }, // retirada de Nuevos personajes; queda como personaje inicial para las cuentas web existentes
  { id: 'skin:net', kind: 'skin', name: 'Net', ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: 'skin:mat', kind: 'skin', name: 'Mat', ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: 'skin:isa', kind: 'skin', name: 'Isa', ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: 'skin:rin', kind: 'skin', name: 'Rin', ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: 'skin:jun', kind: 'skin', name: 'Jun', ...CHARACTER_PRICE, minLevel: 1, available: true }, // (03-12-2026) sale del Pase (ahora GUS): se vende como los demás
  // estilos (estela de los golpes)
  { id: 'style:blue', kind: 'style', name: 'Azul', price: 40, clp: 490, minLevel: 1, available: true }, // (24-11-2026) regalo del tutorial (nivel 10)
  { id: 'style:red', kind: 'style', name: 'Rojo', price: 40, clp: 490, minLevel: 1, available: true },
  { id: 'style:green', kind: 'style', name: 'Verde', price: 40, clp: 490, minLevel: 2, available: true },
  { id: 'style:gold', kind: 'style', name: 'Oro', price: 80, clp: 990, minLevel: 5, available: true },
  // rosado: premio del Pase de Batalla (nivel 5); también se compra
  { id: 'style:pink', kind: 'style', name: 'Rosado', price: 50, clp: 690, minLevel: 1, available: true },
  // (21-11-2026, usuario) EFECTOS DE PELOTA más caros en dinero virtual (\, fx/ballTrailFx.ts). Precios: ESPECIAL como los poderes especiales (40 / $1.490),
  // ÉPICA 60 / $1.990 y LEGENDARIA 100 / $2.490 (referencia: solo se pagan con dinero real).
  { id: 'style:rainbow', kind: 'style', name: 'Arcoíris', price: 100, clp: 2490, minLevel: 1, available: true },
  { id: 'style:ember', kind: 'style', name: 'Brasas', price: 120, clp: 1490, minLevel: 1, available: true },
  { id: 'style:frost', kind: 'style', name: 'Hielo', price: 120, clp: 1490, minLevel: 1, available: true },
  { id: 'style:neon', kind: 'style', name: 'Neón', price: 120, clp: 1490, minLevel: 1, available: true },
  { id: 'style:smoke', kind: 'style', name: 'Humo', price: 120, clp: 1490, minLevel: 1, available: true },
  { id: 'style:tulip', kind: 'style', name: 'Tulipanes', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'style:hearts', kind: 'style', name: 'Corazones', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'style:stars', kind: 'style', name: 'Estrellas', price: 100, clp: 2490, minLevel: 1, available: true },
  // poderes del INFERNO (el FUEGO es de todos; el HIELO viene con Mai)
  { id: 'inferno:fire', kind: 'inferno', name: 'Fuego', price: 40, clp: 1490, minLevel: 1, available: true }, // (24-11-2026, usuario) FUEGO ya no es gratis
  { id: 'inferno:ice', kind: 'inferno', name: 'Hielo', price: 40, clp: 1490, minLevel: 1, available: true },
  { id: 'inferno:wind', kind: 'inferno', name: 'Viento', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'inferno:lightning', kind: 'inferno', name: 'Rayo', price: 80, clp: 2490, minLevel: 1, available: true },
  { id: 'inferno:tulip', kind: 'inferno', name: 'Tulipán', price: 100, clp: 2790, minLevel: 1, available: true }, // (12-12-2026, usuario) ÉPICA: precio de las ULTIS épicas
  { id: 'inferno:shadow', kind: 'inferno', name: 'Sombra', price: 80, clp: 2490, minLevel: 1, available: true }, // (17-11-2026) ULTI de SOMBRA
  { id: 'inferno:light', kind: 'inferno', name: 'Luz', price: 80, clp: 2490, minLevel: 1, available: true }, // (17-11-2026) ULTI de LUZ
  // (17-11-2026) ULTI ULTRA EFECTO (sin hoja: pelota normal + ventilador de aire gigante). ÉPICA (decisión del usuario): por encima de las
  // ULTIS especiales (80 / $2.490). $2.790 cumple la regla de precios (100 de dinero = 2 Puñados, $2.980)
  { id: 'inferno:ultra', kind: 'inferno', name: 'Ultra Efecto', price: 100, clp: 2790, minLevel: 1, available: true },
  // (17-11-2026) ULTI RÁFAGA (sin hoja: pelota real + ráfaga visual de pelotas). ÉPICA y mismo precio que ULTRA EFECTO
  { id: 'inferno:barrage', kind: 'inferno', name: 'Ráfaga', price: 100, clp: 2790, minLevel: 1, available: true },
  // (11-12-2026, usuario) ULTI BOLA DE ÁCIDO (sin hoja: esfera verde por código). ÉPICA, mismo precio que ULTRA EFECTO y RÁFAGA
  { id: 'inferno:acid', kind: 'inferno', name: 'Bola de Ácido', price: 100, clp: 2790, minLevel: 1, available: true },
  // (12-12-2026, usuario) ULTI METEORITOS (sin hoja: bola ardiente y rocas por código). ÉPICA, mismo precio que las otras épicas
  // (17-11-2026) ULTI BOLA DE ENERGÍA: la primera ULTI LEGENDARIA (cinemática extra: carga de 6 s, peloteo automático y bola gigante).
  // Por encima de las épicas ($2.790): 130 de dinero = 1 Fajo ($2.990), justo en la regla de precios. Solo dinero real y, como toda
  // legendaria no se veía en la Tienda; ESTA sí se VE (ShopScene LEGEND_VIEWABLE, 17-11-2026: demo con 4 máquinas)
  { id: 'inferno:energy', kind: 'inferno', name: 'Bola de Energía', price: 130, clp: 2990, minLevel: 1, available: true },
  // (17-11-2026) ULTI HURACÁN: segunda LEGENDARIA (precio de toda legendaria: LEGENDARY_PRICE, más abajo)
  { id: 'inferno:hurricane', kind: 'inferno', name: 'Huracán', price: 130, clp: 2990, minLevel: 1, available: true },
  { id: 'inferno:helicopter', kind: 'inferno', name: 'Tornado', price: 130, clp: 2990, minLevel: 1, available: true },
  // (13-12-2026, usuario) ULTI APOCALIPSIS: rareza APOCALIPSIS (APOCALIPSIS_PRICE, más abajo). Solo sale en la Tienda UN día por semana (shopRotation.ts)
  { id: 'inferno:apocalipsis', kind: 'inferno', name: 'Meteoro', /* (14-12-2026, usuario) antes 'Apocalipsis' (es la rareza) */ price: 13000, clp: 199990, minLevel: 1, available: true },
  // poderes del ESPECIAL (SMASH). El fuego es de todos
  { id: 'smash:fire', kind: 'smash', name: 'Fuego', price: 45, clp: 1390, minLevel: 1, available: true }, // (24-11-2026, usuario) FUEGO ya no es gratis
  { id: 'smash:ice', kind: 'smash', name: 'Hielo', price: 45, clp: 1390, minLevel: 1, available: true },
  { id: 'smash:wind', kind: 'smash', name: 'Viento', price: 50, clp: 1490, minLevel: 1, available: true },
  { id: 'smash:lightning', kind: 'smash', name: 'Rayo', price: 55, clp: 1990, minLevel: 1, available: true },
  { id: 'smash:shadow', kind: 'smash', name: 'Sombra', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'smash:light', kind: 'smash', name: 'Luz', price: 60, clp: 1990, minLevel: 1, available: true },
  // (17-11-2026) COMETA: primer ESPECIAL ÉPICO (más rareza, más precio): solo dinero real; su price en dinero queda de referencia
  { id: 'smash:comet', kind: 'smash', name: 'Cometa', price: 85, clp: 2490, minLevel: 1, available: true },
  { id: 'smash:prism', kind: 'smash', name: 'Prisma', price: 85, clp: 2490, minLevel: 1, available: true },
  { id: 'smash:paint', kind: 'smash', name: 'Pintura', price: 85, clp: 2490, minLevel: 1, available: true },
  { id: 'smash:pixel', kind: 'smash', name: 'Pixel', price: 85, clp: 2490, minLevel: 1, available: true }, // (10-12-2026, usuario) ÉPICO
  { id: 'smash:girasol', kind: 'smash', name: 'Girasol', price: 85, clp: 2490, minLevel: 1, available: true },
  // (18-11-2026) DRAGÓN: primer ESPECIAL LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: 'smash:dragon', kind: 'smash', name: 'Dragón', price: 130, clp: 2990, minLevel: 1, available: true },
  { id: 'smash:kraken', kind: 'smash', name: 'Kraken', price: 130, clp: 2990, minLevel: 1, available: true },
  { id: 'smash:lava', kind: 'smash', name: 'Lava', price: 130, clp: 2990, minLevel: 1, available: true }, // (09-12-2026) LEGENDARIO
  // efectos de CARGA (el aro bajo el jugador al cargar un golpe). Nxo trae el de fuego y Mai el de tulipán; el clásico es de todos
  { id: 'charge:fire', kind: 'charge', name: 'Fuego', price: 35, clp: 1290, minLevel: 1, available: true },
  { id: 'charge:energy', kind: 'charge', name: 'Energía', price: 35, clp: 1290, minLevel: 1, available: true },
  { id: 'charge:hielo', kind: 'charge', name: 'Hielo', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:light', kind: 'charge', name: 'Rayo', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:wild', kind: 'charge', name: 'Viento', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:tulip', kind: 'charge', name: 'Tulipán', price: 45, clp: 1390, minLevel: 1, available: true },
  { id: 'charge:shadow', kind: 'charge', name: 'Sombra', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:luz', kind: 'charge', name: 'Luz', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:glitch', kind: 'charge', name: 'Glitch', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:arena', kind: 'charge', name: 'Arena', price: 60, clp: 1990, minLevel: 1, available: true },
  { id: 'charge:time', kind: 'charge', name: 'Tiempo', price: 130, clp: 2990, minLevel: 1, available: true },
  { id: 'charge:volcan', kind: 'charge', name: 'Volcán', price: 130, clp: 2990, minLevel: 1, available: true },
  { id: 'charge:galaxia', kind: 'charge', name: 'Galaxia', price: 130, clp: 2990, minLevel: 1, available: true },
  // poderes del DEFENSIVO (el DASH es de todos)
  { id: 'defensive:blink', kind: 'defensive', name: 'Destello', price: 50, clp: 1490, minLevel: 1, available: true },
  { id: 'defensive:shadow', kind: 'defensive', name: 'Sombra', price: 50, clp: 1490, minLevel: 1, available: true },
  { id: 'defensive:jump', kind: 'defensive', name: 'Supersalto', price: 50, clp: 1490, minLevel: 1, available: true },
  { id: 'defensive:skate', kind: 'defensive', name: 'Patinaje', price: 50, clp: 1490, minLevel: 1, available: true },
  // (18-11-2026) RELÁMPAGO: primer DEFENSIVO ÉPICO (solo dinero real; el price en dinero queda de referencia)
  { id: 'defensive:lightning', kind: 'defensive', name: 'Relámpago', price: 85, clp: 2490, minLevel: 1, available: true },
  { id: 'defensive:wings', kind: 'defensive', name: 'Alas de Fuego', price: 85, clp: 2490, minLevel: 1, available: true }, // (12-12-2026) ÉPICO, junto a RELÁMPAGO
  // (18-11-2026) TIEMPO LENTO: primer DEFENSIVO LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: 'defensive:slowmo', kind: 'defensive', name: 'Impacto', price: 130, clp: 2990, minLevel: 1, available: true }, // (09-12-2026) antes TIEMPO LENTO (mismo id)
  { id: 'defensive:flash', kind: 'defensive', name: 'Samurai', price: 130, clp: 2990, minLevel: 1, available: true },
  // (usuario) EMBESTIDA: DEFENSIVO ÉPICO del PERRO. Solo se vende en MASCOTAS (petOnly: fuera de la rotación de la Tienda y del Pase)
  { id: 'defensive:perro', kind: 'defensive', name: 'Embestida', price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  { id: 'defensive:flaca', kind: 'defensive', name: 'Coletazo', price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true }, // (09-12-2026) el de FLACA
  { id: 'defensive:gorda', kind: 'defensive', name: 'Coletazo', price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true }, // (09-12-2026) el de GORDA
  { id: 'defensive:oddie', kind: 'defensive', name: 'Coletazo', price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  // ESTILOS DE ZONA (16-11-2026, domain/zoneSkins.ts; la ELÉCTRICA es de todos): FUEGO épica y SOMBRA legendaria = solo dinero real
  { id: 'zone:fire', kind: 'zone', name: 'Fuego', price: 80, clp: 1990, minLevel: 1, available: true },
  { id: 'zone:shadow', kind: 'zone', name: 'Sombra', price: 100, clp: 2490, minLevel: 1, available: true },
  // (03-12-2026, usuario) HIELO y TÓXICO épicas (como FUEGO), LUZ legendaria (como SOMBRA)
  { id: 'zone:ice', kind: 'zone', name: 'Hielo', price: 80, clp: 1990, minLevel: 1, available: true },
  { id: 'zone:toxic', kind: 'zone', name: 'Tóxico', price: 80, clp: 1990, minLevel: 1, available: true },
  { id: 'zone:divine', kind: 'zone', name: 'Luz', price: 100, clp: 2490, minLevel: 1, available: true },
  // (16-12-2026, usuario) MASCOTAS: se compran aparte de su DEFENSIVO (precio por rareza: PET_PRICE). JAMES (perro) no se vende: es el regalo al abrir MASCOTAS
  { id: 'mascota:flaca', kind: 'mascota', name: 'Flaca', price: 0, clp: 0, minLevel: 1, available: true, petOnly: true },
  { id: 'mascota:gorda', kind: 'mascota', name: 'Gorda', price: 0, clp: 0, minLevel: 1, available: true, petOnly: true },
  { id: 'mascota:oddie', kind: 'mascota', name: 'Oddie', price: 0, clp: 0, minLevel: 1, available: true, petOnly: true },
];
/** Rareza de un ítem de la Tienda por su id (undefined = sin clasificar o no está en la Tienda: FUEGO, DASH). */
/** (08-12-2026, usuario) rareza de cada MASCOTA (id fijo de domain/player.ts MascotaId): todas ÉPICAS */
export const MASCOTA_RARITY: Record<MascotaId, ItemRarity> = { perro: 'epica', flaca: 'epica', gorda: 'epica', oddie: 'epica' };
export function itemRarity(id: string): ItemRarity | undefined {
  return SHOP_ITEMS.find((i) => i.id === id)?.rarity ?? GIFT_RARITY[id] ?? (DEFAULT_ITEMS.has(id) ? 'default' : id.startsWith('color:') ? 'especial' : undefined); // (10-12-2026, usuario) ESTILOS de ropa (color:<id>:<skin>): especiales
}
/** (24-11-2026, usuario) lo inicial de todos, de rareza DEFAULT (no se vende): ESPECIAL y ULTI DEFAULT, DASH, carga y color clásicos, sin estela */
/** (24-11-2026) rareza de los colores de ropa que no se venden (regalos) */
const GIFT_RARITY: Record<string, ItemRarity> = { 'color:gris': 'especial', 'charge:pulso': 'especial' }; // (09-12-2026) PULSO: regalo del tutorial (nivel 10)
const DEFAULT_ITEMS = new Set<string>(['smash:default', 'inferno:default', 'defensive:dash', 'charge:classic', 'style:classic', 'color:classic']);

/**
 * (12-11-2026) Un ítem no se puede comprar antes de que se desbloquee la habilidad a la que pertenece (domain/unlocks.ts): sin esto
 * un jugador de nivel 1 compraba poderes del ESPECIAL, el DEFENSIVO o la ULTI que aún no puede usar. El nivel de cada ítem es el mayor
 * entre el suyo y el de su habilidad; el nivel de desbloqueo se cambia solo en unlocks.ts.
 */
/**
 * (17-11-2026, usuario) PRECIO DE TODA LEGENDARIA: $59.990 CLP (solo dinero real). Su `price` en dinero queda de referencia y alto (3.500):
 * así la regla de precios en CLP se cumple (juntar 3.500 de dinero con paquetes cuesta más que $59.990).
 */
/** (21-11-2026) precio en CLP de un EMOTE LEGENDARIO en la oferta de la Tienda (solo dinero real; pasarela pendiente). Provisional: tomado de la referencia ($4.990). */
export const LEGENDARY_EMOTE_CLP = 4990;
export const LEGENDARY_PRICE = { clp: 59990, price: 3500 } as const;
/**
 * (13-12-2026, usuario) PRECIO DE TODO APOCALIPSIS: $199.990 CLP. Su dinero virtual: 13.000 (docs/APOCALIPSIS.md: juntarlo con paquetes
 * cuesta $209.960, cumple la regla de precios en CLP); queda de referencia. Nunca rebaja, regalo, Pase ni ruleta.
 */
export const APOCALIPSIS_PRICE = { clp: 199990, price: 13000 } as const;
/** (21-11-2026, usuario) PRECIO EN DINERO VIRTUAL DE TODA ÉPICA: 600, alto a propósito (un casual junta ~274 en 60 días). Su CLP no cambia: sigue siendo más barato que juntar 600 con los paquetes. */
// (16-12-2026, usuario: "que alcance para especiales pero no para épicos en una semana") 600 -> 240: ~3 semanas de un jugador REGULAR
// (tools/sim-economy: regular junta ~102 la semana 1 y ~244 a la 3; el intenso con suerte ~178 la semana 1). Los especiales (70-80) alcanzan en 1 semana.
export const EPIC_PRICE = 240;
// REGLA DEL DINERO VIRTUAL (21-11-2026, usuario): todo se compra con dinero virtual Y con dinero real, MENOS lo LEGENDARIO (solo dinero real)
/**
 * (02-12-2026, usuario) PRECIO ÚNICO POR RAREZA para ULTI, ESPECIAL y DEFENSIVO. Todo (también lo LEGENDARIO) se compra con dinero virtual y real.
 * ESPECIAL y DEFENSIVO cuestan lo mismo entre sí: ~10 menos que la ULTI de su rareza (la legendaria, exagerada pero menor que la ULTI).
 */
/**
 * (16-12-2026, usuario) PRECIO EN CLP POR RAREZA de ULTI, ESPECIAL, DEFENSIVO y ZONA: especial $990, épica $2.990, legendaria $69.990
 * (APOCALIPSIS sigue en APOCALIPSIS_PRICE). La legendaria cuesta 4.500 de dinero virtual (= Caja fuerte, $69.990): así se cumple la regla de precios.
 */
export const POWER_CLP: Partial<Record<ItemRarity, number>> = { especial: 990, epica: 2990, legendaria: 69990 };
export const POWER_LEGENDARY_PRICE = { clp: 69990, price: 4500 } as const;
const POWER_KINDS: readonly ItemKind[] = ['inferno', 'smash', 'defensive', 'zone'];
/**
 * (16-12-2026, usuario) MASCOTAS por rareza: especial $2.990, épica $6.990, legendaria $39.990. Su dinero virtual cumple la regla de precios
 * (130 = Fajo $2.990; 350 = Maletín $6.990; 2.300: juntarlo cuesta $41.980 o más).
 */
export const PET_PRICE: Partial<Record<ItemRarity, { clp: number; price: number }>> = { especial: { clp: 2990, price: 130 }, epica: { clp: 6990, price: 350 }, legendaria: { clp: 39990, price: 2300 } };
/** (16-12-2026, usuario) DEFENSIVO de MASCOTA: $3.990 (150 de dinero virtual: juntarlo cuesta $4.470 o más) */
export const PET_DEFENSIVE_PRICE = { clp: 3990, price: 150 } as const;
export const POWER_PRICE: Record<'inferno' | 'smash' | 'defensive', Partial<Record<ItemRarity, number>>> = {
  inferno: { especial: 80, epica: EPIC_PRICE, legendaria: POWER_LEGENDARY_PRICE.price, apocalipsis: APOCALIPSIS_PRICE.price },
  smash: { especial: 70, epica: EPIC_PRICE - 10, legendaria: POWER_LEGENDARY_PRICE.price },
  defensive: { especial: 70, epica: EPIC_PRICE - 10, legendaria: POWER_LEGENDARY_PRICE.price },
};
export const SHOP_ITEMS: ShopItem[] = BASE_ITEMS.map(withRarity).map((it) => {
  const { realMoneyOnly: _r, ...free } = it; // (02-12-2026) ya nada es solo dinero real
  const legend = it.rarity === 'apocalipsis' ? { ...free, ...APOCALIPSIS_PRICE } : it.rarity === 'legendaria' ? { ...free, ...LEGENDARY_PRICE } : it.rarity === 'epica' ? { ...free, price: EPIC_PRICE } : free;
  if (it.kind === 'mascota') return { ...free, ...(PET_PRICE[it.rarity ?? 'epica'] ?? PET_PRICE.epica!) };
  if (it.kind === 'defensive' && it.petOnly) return { ...free, ...PET_DEFENSIVE_PRICE };
  const fixed = it.kind === 'inferno' || it.kind === 'smash' || it.kind === 'defensive' ? POWER_PRICE[it.kind][it.rarity ?? 'especial'] : undefined;
  const priced = fixed === undefined ? legend : { ...legend, price: fixed };
  // ULTI, ESPECIAL, DEFENSIVO y ZONA: CLP por rareza (y la legendaria, 4.500 de dinero virtual)
  if (!POWER_KINDS.includes(it.kind) || it.rarity === 'apocalipsis') return priced;
  const clp = POWER_CLP[it.rarity ?? 'especial'];
  if (clp === undefined) return priced;
  return it.rarity === 'legendaria' ? { ...priced, ...POWER_LEGENDARY_PRICE } : { ...priced, clp };
});
function withRarity(it: (typeof BASE_ITEMS)[number]): ShopItem {
  // (03-12-2026, usuario) en la Tienda TODO se puede comprar desde cualquier nivel (antes: el nivel de desbloqueo de su tipo y el de algunos estilos)
  const base = { ...it, minLevel: 1 };
  // (21-11-2026) REGLA DEL DINERO VIRTUAL: normal, especial y ÉPICA se compran con dinero virtual y con dinero real (la épica cuesta EPIC_PRICE); solo la LEGENDARIA es solo dinero real
  // (más abajo: ULTIS, y CARGANDO GOLPE según su rareza).
  // (14-11-2026) TODAS las ULTIS cuestan dinero real y son de rareza ESPECIAL (aún no hay ULTIS gratuitas). Su price en dinero virtual
  // queda solo como referencia (regla de precios en CLP y total de la tienda); no se puede pagar con él.
  // (17-11-2026) ULTRA EFECTO es la primera ULTI ÉPICA (decisión del usuario); RÁFAGA (17-11-2026) también
  // (17-11-2026) BOLA DE ENERGÍA: primera ULTI LEGENDARIA
  if (it.kind === 'inferno') {
    const power = it.id.slice('inferno:'.length);
    const rarity = power === 'apocalipsis' ? 'apocalipsis' : isInfernoPower(power) && isLegendaryInferno(power) ? 'legendaria' : power === 'tulip' || power === 'ultra' || power === 'barrage' || power === 'acid' ? 'epica' : 'especial';
    return { ...base, rarity };
  }
  // (16-11-2026) ESTILOS DE ZONA (decisión del usuario): FUEGO épica, SOMBRA legendaria; las dos, solo dinero real
  if (it.kind === 'mascota') return { ...base, rarity: MASCOTA_RARITY[it.id.slice('mascota:'.length) as MascotaId] };
  if (it.kind === 'zone') return { ...base, rarity: it.id === 'zone:shadow' || it.id === 'zone:divine' ? ('legendaria' as const) : ('epica' as const) };
  // (14-11-2026) ESPECIAL y DEFENSIVO: todos especiales, menos el DESTELLO (normal)
  // (17-11-2026) COMETA: ÉPICA (solo dinero real)
  if (it.id === 'defensive:slowmo' || it.id === 'defensive:flash') return { ...base, rarity: 'legendaria' as const, realMoneyOnly: true };
  if (it.id === 'defensive:lightning') return { ...base, rarity: 'epica' as const }; // (18-11-2026) RELÁMPAGO
  if (it.id === 'defensive:wings') return { ...base, rarity: 'epica' as const }; // (12-12-2026) ALAS DE FUEGO: ÉPICO
  if (it.id === 'defensive:perro' || it.id === 'defensive:flaca' || it.id === 'defensive:gorda' || it.id === 'defensive:oddie') return { ...base, rarity: 'epica' as const };
  if (it.id === 'smash:comet' || it.id === 'smash:prism' || it.id === 'smash:paint' || it.id === 'smash:pixel' || it.id === 'smash:girasol') return { ...base, rarity: 'epica' as const };
  if (it.id === 'smash:dragon' || it.id === 'smash:kraken' || it.id === 'smash:lava') return { ...base, rarity: 'legendaria' as const, realMoneyOnly: true };
  if (it.kind === 'smash' || it.kind === 'defensive') return { ...base, rarity: 'especial' as const }; // (24-11-2026) DESTELLO: de normal a especial
  // CARGANDO GOLPE: Fuego normal; Energía, Hielo, Rayo y Viento especiales; Glitch, Tulipán, Sombra y Luz épicos; Tiempo legendario.
  if (it.kind === 'charge') {
    if (it.id === 'charge:time' || it.id === 'charge:volcan' || it.id === 'charge:galaxia') return { ...base, rarity: 'legendaria' as const };
    if (it.id === 'charge:glitch') return { ...base, rarity: 'epica' as const };
    const rarity = it.id === 'charge:fire' || it.id === 'charge:energy' || it.id === 'charge:hielo' || it.id === 'charge:light' || it.id === 'charge:wild' ? ('especial' as const) : ('epica' as const);
    return { ...base, rarity };
  }
  // (15-11-2026) EFECTOS DE PELOTA (decididos con el usuario): Brasas, Hielo, Neón y Humo = especial; Tulipanes y Corazones = épica;
  // Estrellas y Arcoíris = legendarias (épica y legendaria, solo dinero real). Rojo, Verde, Oro y Rosado = normales (dinero virtual y Pase).
  if (it.kind === 'style') {
    const STYLE_RARITY: Partial<Record<string, ItemRarity>> = { 'style:ember': 'especial', 'style:frost': 'especial', 'style:neon': 'especial', 'style:smoke': 'especial', 'style:tulip': 'epica', 'style:hearts': 'epica', 'style:stars': 'legendaria', 'style:rainbow': 'legendaria', 'style:blue': 'especial', 'style:red': 'especial', 'style:green': 'especial', 'style:gold': 'especial', 'style:pink': 'especial' }; // (24-11-2026) los 4 que eran normal: especial
    const rarity = STYLE_RARITY[it.id];
    if (rarity) return { ...base, rarity };
  }
  return base;
}
/*
 * REGLA DE PRECIOS EN CLP (docs/ECONOMIA.md): el precio directo de un ítem nunca es más caro que juntar su dinero con los
 * paquetes de abajo (ej. un ítem de 50 de dinero cuesta como mucho $1.490 = "Puñado"). tools/sim-economy.mjs lo revisa.
 */

/** Paquetes de DINERO virtual que se compran con dinero real (CLP). Referencia: ~$35 CLP por unidad, con bonus en los grandes. */
export interface CashPack {
  id: string;
  name: string;
  cash: number;
  clp: number;
  /** cinta de la tarjeta en la Tienda */
  tag?: 'popular' | 'best';
}
/** Paquetes de DINERO (se compran con CLP): cuanto más grande, más dinero por peso. */
export const CASH_PACKS: CashPack[] = [
  { id: 'cash-s', name: 'Puñado', cash: 50, clp: 1490 },
  { id: 'cash-m', name: 'Fajo', cash: 130, clp: 2990 },
  { id: 'cash-l', name: 'Maletín', cash: 350, clp: 6990, tag: 'popular' },
  { id: 'cash-xl', name: 'Bolsa', cash: 750, clp: 13990 },
  { id: 'cash-xxl', name: 'Cofre', cash: 2000, clp: 34990 },
  { id: 'cash-max', name: 'Caja fuerte', cash: 4500, clp: 69990, tag: 'best' },
];

/** Equivalencia interpolada entre Bolsa y Cofre, redondeada a la centena. */
export const RENAME_PRICE = { clp: 19_990, cash: 1_100 } as const;

/** "$1.490 CLP" */
export const clpLabel = (clp: number) => `$${clp.toLocaleString('es-CL')} CLP`;

/** (26-11-2026, usuario) DEFENSIVOS del tutorial: los únicos en la tienda hasta TUTORIAL_SHOP_UNTIL y a TUTORIAL_PRICE hasta el nivel 19 */
export const TUTORIAL_DEFENSIVES: ItemId[] = ['defensive:blink', 'defensive:shadow', 'defensive:skate'];
export const TUTORIAL_PRICE = 20;
export const TUTORIAL_SHOP_UNTIL = 5;
/** precio que paga el jugador de nivel `level` (los 3 defensivos del tutorial, más baratos mientras dura) */
export function priceFor(item: ShopItem, level: number, owned: readonly string[] = []): number {
  if (item.kind === 'skin') return characterPrice(item.id, owned);
  return level < 20 && TUTORIAL_DEFENSIVES.includes(item.id) ? Math.min(item.price, TUTORIAL_PRICE) : item.price;
}
/** (02-12-2026, usuario) PERSONAJE: 100 de dinero si ya tienes un personaje con su misma pasiva; 120 si no */
// (16-12-2026, usuario) 120/100 -> 200/170 (nuevo / con su misma pasiva)
export const CHARACTER_PRICE_SAME = 170;
export const CHARACTER_PRICE_NEW = CHARACTER_PRICE.price;
export function characterPrice(id: string, owned: readonly string[]): number {
  const pas = passiveOf(id.split(':')[1] ?? '')?.id;
  const same = !!pas && owned.some((o) => o !== id && o.startsWith('skin:') && passiveOf(o.slice(5))?.id === pas);
  return same ? CHARACTER_PRICE_SAME : CHARACTER_PRICE_NEW;
}
/**
 * (03-12-2026, usuario) el precio REAL del personaje también baja con el virtual: 120 → $6.990 (CHARACTER_PRICE.clp) y 100 → $5.990
 * (~6.990 × 100/120, redondeado a un precio de tienda).
 */
// (16-12-2026, usuario) 200 -> $5.490 (CHARACTER_PRICE.clp) y 170 -> $4.390: no más caros que su dinero en paquetes ($5.960 / $4.480)
export const CHARACTER_CLP_SAME = 4390;
/** precio en CLP que paga el jugador (los personajes según su pasiva; el resto, el del catálogo) */
export function clpFor(item: ShopItem, owned: readonly string[] = []): number {
  if (item.kind === 'skin' && characterPrice(item.id, owned) === CHARACTER_PRICE_SAME) return CHARACTER_CLP_SAME;
  return item.clp;
}
export function shopItem(id: ItemId): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}
