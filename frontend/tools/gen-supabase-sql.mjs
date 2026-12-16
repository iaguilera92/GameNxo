/**
 * BASE DE DATOS INICIAL de Supabase (09-12-2026, usuario): genera backend/db/RacketsFuryBD.sql con TODAS las tablas, la seguridad
 * (RLS activado y sin permisos para la app) y los datos de hoy (catálogo, precios, productos de las tiendas, pase, ruleta, cofres, ligas,
 * misiones, eventos, configuración…), leídos de src/domain/: nada se copia a mano. Diseño de tablas y columnas: docs/BASE-DE-DATOS.md.
 *
 * Uso (desde frontend/):  npx tsx tools/gen-supabase-sql.mjs
 *
 * El .sql se pega en Supabase (SQL Editor) y se ejecuta entero. Se puede ejecutar más de una vez: crea lo que falta y NO pisa filas que ya
 * existen (los precios cambiados en la BD se conservan). Volver a generarlo cuando el código agregue algo al catálogo.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// los módulos del dominio no tocan el navegador al importarse; por si alguno lee el almacenamiento local
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, '../src');
const OUT = resolve(HERE, '../../backend/db/RacketsFuryBD.sql');
const dom = (m) => import(`../src/domain/${m}.ts`);

const shop = await dom('shopCatalog');
const smash = await dom('smashPowers');
const def = await dom('defensivePowers');
const inf = await dom('infernoPowers');
const chargeFx = await dom('chargeFx');
const colors = await dom('charColors');
const zone = await dom('zoneSkins');
const emotes = await dom('emotes');
const passives = await dom('characterPassives');
const defEvo = await dom('defensiveEvolution');
const frames = await dom('profileFrames');
const pets = await dom('pets');
const ranks = await dom('ranks');
const rankedCfg = await dom('rankedConfig');
const l2v2 = await dom('league2v2');
const coins2v2 = await dom('coins2v2');
const unlocks = await dom('unlocks');
const missions = await dom('matchMissions');
const tmissions = await dom('tutorialMissions');
const ev = await dom('eventosConfig');
const bpCfg = await dom('battlePassConfig');
const bp = await dom('battlePass');
const wheel = await dom('wheelConfig');
const chest = await dom('chest');
const login = await dom('dailyLogin');
const rot = await dom('shopRotation');
const friends = await dom('friends');
const risk = await dom('riskMode');
const player = await dom('player');
const tutorial = await dom('tutorial');
const tutorialMatch = await dom('tutorialMatch');
const shopGift = await dom('shopGift');
const blurbs = await dom('shopBlurbs');
const zoneProgress = await dom('zoneProgress');
const earnings = await dom('earnings'); // (cambio 821) orígenes de lo ganado
const { CATALOG } = await import('../src/characters/catalog.ts');
const cfg = await import('../src/config.ts');
const petArt = await import('../src/mascotas/mascotaArt.ts');
const { USERNAME } = await import('../../backend/src/friends/playerName.ts');

// ================================================================ utilidades
const fail = (msg) => {
  throw new Error(`gen-supabase-sql: ${msg}`);
};
const read = (rel) => readFileSync(resolve(SRC, rel), 'utf8');
/** valor de un archivo que no se exporta (se lee el texto): falla si el código cambió de forma */
const grab = (text, re, what) => text.match(re)?.[1] ?? fail(`no se encontró ${what}`);
const NL = '\n';
const cap = (t) => t.charAt(0) + t.slice(1).toLowerCase();
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const raw = (sql) => ({ raw: sql });
const json = (v) => raw(`'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`);
const inList = (list) => list.map((v) => `'${v}'`).join(', ');

/** literal SQL de un valor (undefined = columna olvidada: error) */
function lit(v, where) {
  if (v === undefined) fail(`valor sin definir en ${where}`);
  if (v === null) return 'null';
  if (typeof v === 'object' && 'raw' in v) return v.raw;
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) fail(`número inválido en ${where}`);
    return String(v);
  }
  if (Array.isArray(v)) {
    if (!v.every(Number.isInteger)) fail(`arreglo no entero en ${where}`);
    return `'{${v.join(',')}}'`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** INSERT de varias filas que NO pisa las que ya existen (precios y datos cambiados en la BD se conservan) */
function insert(table, rows) {
  if (!rows.length) fail(`sin filas para ${table}`);
  const cols = Object.keys(rows[0]);
  for (const r of rows) {
    const keys = Object.keys(r);
    if (keys.length !== cols.length || keys.some((k, i) => k !== cols[i])) fail(`fila con otras columnas en ${table}: ${JSON.stringify(r)}`);
  }
  const lines = rows.map((r) => `  (${cols.map((c) => lit(r[c], `${table}.${c}`)).join(', ')})`);
  return `insert into public.${table} (${cols.join(', ')}) values\n${lines.join(',\n')}\non conflict do nothing;\n`;
}

const unique = (rows, key, table) => {
  const seen = new Set();
  for (const r of rows) {
    const k = key(r);
    if (seen.has(k)) fail(`clave repetida en ${table}: ${k}`);
    seen.add(k);
  }
  return seen;
};
/** comprueba una referencia (clave foránea) antes de generar el SQL */
const refs = (rows, col, ids, table) => {
  for (const r of rows) if (r[col] !== null && !ids.has(r[col])) fail(`${table}.${col} = '${r[col]}' no existe`);
};

/** (10-12-2026, usuario) dónde se creó la cuenta (usuarios.plataforma; Capacitor.getPlatform() de la app) */
const PLATAFORMAS = ['web', 'android', 'ios'];
const ITEM_TIPOS = ['ability','skin', 'style', 'inferno', 'charge', 'defensive', 'smash', 'emote', 'color', 'zone', 'mascota'];
const LINEAS = { free: 'gratis', prem: 'premium' };

// ================================================================ CATÁLOGO: datos desde el código

// ---- rarezas
const RAREZAS = Object.entries(shop.RARITY_LABEL).map(([id, nombre], i) => ({ id, nombre, orden: i }));
const rarezaIds = unique(RAREZAS, (r) => r.id, 'rarezas');

// ---- pasivas (el COMBO de cada una: la card de la pasiva de la pantalla de inicio, PICK_BENEFITS)
const onboarding = read('scenes/OnboardingScene.ts');
const combos = {};
for (const m of onboarding.matchAll(/^\s*(\w+): \['([^']*)', '([^']*)'\],/gm)) combos[m[1]] = m[3];
const M = passives.MASTERY;
const PASIVAS = [];
for (const p of Object.values(passives.PASSIVES)) {
  if (PASIVAS.some((x) => x.id === p.id)) continue;
  PASIVAS.push({
    id: p.id,
    nombre: p.name,
    descripcion: p.short,
    combo: combos[p.id] ?? fail(`sin combo para la pasiva ${p.id}`),
    valor_min: M.pctPerLevel,
    valor_max: Math.round(M.maxLevel * M.pctPerLevel * 1000) / 1000,
  });
}
if (PASIVAS.length !== 5) fail(`se esperaban 5 pasivas y hay ${PASIVAS.length}`);
const pasivaIds = unique(PASIVAS, (r) => r.id, 'personajes_pasivas');

// ---- personajes: los del catálogo y los del Pase que aún no se pueden jugar (solo retrato: `soon`)
const S = bpCfg.BP_SEASON;
const bpRewards = [S.welcome.free, S.welcome.prem, ...S.tiers.flatMap((t) => [t.free, t.prem])];
const PERSONAJES = CATALOG.map((c) => ({ id: c.id, nombre: c.name, pasiva_id: passives.passiveOf(c.id)?.id ?? null, jugable: true, activo: true }));
for (const r of bpRewards) {
  if (r.kind !== 'character' || PERSONAJES.some((p) => p.id === r.skin)) continue;
  PERSONAJES.push({ id: r.skin, nombre: r.name, pasiva_id: null, jugable: !r.soon, activo: true });
}
const personajeIds = unique(PERSONAJES, (r) => r.id, 'personajes');
refs(PERSONAJES, 'pasiva_id', pasivaIds, 'personajes');

// ---- ítems: todo lo que se puede tener o comprar
const ITEMS = [];
const addItem = (it) => {
  if (ITEMS.some((x) => x.id === it.id)) fail(`ítem repetido ${it.id}`);
  ITEMS.push({
    id: it.id,
    tipo: it.tipo,
    nombre: it.nombre,
    rareza_id: it.rareza_id ?? null,
    personaje_id: it.personaje_id ?? null,
    precio_dinero: it.precio_dinero ?? null,
    precio_clp: it.precio_clp ?? null,
    nivel_minimo: it.nivel_minimo ?? 1,
    solo_dinero_real: it.solo_dinero_real ?? false,
    solo_mascotas: it.solo_mascotas ?? false,
    en_rotacion: it.en_rotacion ?? false,
    admite_descuento: it.admite_descuento ?? false,
    disponible: it.disponible ?? false,
    activo: true,
  });
};
const rarityOf = (id) => shop.itemRarity(id) ?? null;
// habilidades de inicio (ability:dash, ability:smash): el nombre visible está en logic/Abilities.ts (no se importa: usa Phaser)
const abilitiesSrc = read('logic/Abilities.ts');
for (const id of player.STARTER_ITEMS.filter((i) => i.startsWith('ability:'))) {
  const a = id.slice('ability:'.length);
  addItem({ id, tipo: 'ability', nombre: grab(abilitiesSrc, new RegExp(`\\b${a}: \\{\\s*id: '${a}',\\s*name: '([^']+)'`), `el nombre de la habilidad ${a}`) });
}
// los de la Tienda (precio en dinero virtual = el que cobra priceFor; el de un PERSONAJE es CHARACTER_PRICE_NEW, con rebaja por pasiva)
for (const it of shop.SHOP_ITEMS) {
  const skin = it.kind === 'skin';
  addItem({
    id: it.id,
    tipo: it.kind,
    nombre: it.name,
    rareza_id: it.rarity ?? null,
    personaje_id: skin ? it.id.slice('skin:'.length) : null,
    precio_dinero: skin ? shop.CHARACTER_PRICE_NEW : it.price,
    precio_clp: it.clp,
    nivel_minimo: it.minLevel,
    solo_dinero_real: !!it.realMoneyOnly,
    solo_mascotas: !!it.petOnly,
    en_rotacion: !!rot.ROTATION[it.kind] && it.available && !it.petOnly,
    admite_descuento: rot.discountable(it),
    disponible: it.available,
  });
}
// lo inicial de todos (rareza DEFAULT) y los regalos que no se venden (PULSO)
const extras = [];
const addPowerItems = (tipo, defsList) => {
  for (const d of defsList) {
    const id = `${tipo}:${d.id}`;
    if (ITEMS.some((x) => x.id === id)) continue;
    addItem({ id, tipo, nombre: cap(d.name), rareza_id: rarityOf(id) });
    extras.push(id);
  }
};
addPowerItems('smash', smash.SMASH_POWERS);
addPowerItems('inferno', inf.INFERNO_POWERS);
addPowerItems('defensive', def.DEFENSIVE_POWERS);
addPowerItems('charge', chargeFx.CHARGE_FX);
addItem({ id: 'style:classic', tipo: 'style', nombre: 'Por defecto', rareza_id: rarityOf('style:classic') });
extras.push('style:classic');
// personajes que no se venden (los que se eligen al empezar y no están en la Tienda)
for (const c of CATALOG) {
  if (ITEMS.some((x) => x.id === `skin:${c.id}`)) continue;
  addItem({ id: `skin:${c.id}`, tipo: 'skin', nombre: c.name, personaje_id: c.id });
  extras.push(`skin:${c.id}`);
}
// colores: el clásico (de todos), los que el Pase da "para todos" (GRIS) y los de cada personaje (`color:<id>:<personaje>`)
addItem({ id: 'color:classic', tipo: 'color', nombre: cap(colors.charColorInfo('classic').name), rareza_id: rarityOf('color:classic') });
for (const r of bpRewards) {
  if (r.kind !== 'mystery' || !r.first || ITEMS.some((x) => x.id === r.first.item)) continue;
  addItem({ id: r.first.item, tipo: r.first.item.split(':')[0], nombre: r.first.name, rareza_id: rarityOf(r.first.item) });
}
for (const p of bp.mysteryPool('color', false)) {
  addItem({ id: p.item, tipo: 'color', nombre: p.name, personaje_id: p.item.split(':')[2], rareza_id: rarityOf(p.item) });
}
// reacciones (emotes): cada una de UN personaje. Las LEGENDARIAS se venden solo con dinero real (REACCIONES LEGENDARIAS de la Tienda)
for (const legend of [false, true]) {
  for (const p of bp.mysteryPool('emote', legend)) {
    addItem({
      id: p.item,
      tipo: 'emote',
      nombre: p.name,
      personaje_id: p.item.split(':')[2],
      rareza_id: legend ? 'legendaria' : rarityOf(p.item),
      ...(legend ? { precio_clp: shop.LEGENDARY_EMOTE_CLP, solo_dinero_real: true, disponible: true } : {}),
    });
  }
}
if (new Set(emotes.EMOTE_VARIANTS.map((v) => v.item)).size !== ITEMS.filter((i) => i.tipo === 'emote').length) fail('las reacciones no coinciden con EMOTE_VARIANTS');
for (const it of ITEMS) if (!ITEM_TIPOS.includes(it.tipo)) fail(`tipo de ítem desconocido ${it.tipo} (${it.id})`);
ITEMS.sort((a, b) => ITEM_TIPOS.indexOf(a.tipo) - ITEM_TIPOS.indexOf(b.tipo));
const itemIds = unique(ITEMS, (r) => r.id, 'items');
refs(ITEMS, 'rareza_id', rarezaIds, 'items');
refs(ITEMS, 'personaje_id', personajeIds, 'items');
for (const id of player.STARTER_ITEMS) if (!itemIds.has(id)) fail(`ítem de inicio sin fila: ${id}`);

// ---- mascotas: se abren al llegar a la liga de PETS_UNLOCK_LEAGUE. (16-12-2026) Se COMPRAN (ítem mascota:<id>), aparte de su DEFENSIVO;
// la de regalo (pets.FREE_PET) no tiene ítem (item_id null)
const MASCOTAS = petArt.MASCOTA_IDS.map((id) => ({ id, nombre: petArt.MASCOTA_NAME[id], rareza_id: shop.MASCOTA_RARITY[id] ?? null, item_id: itemIds.has(`mascota:${id}`) ? `mascota:${id}` : null, activo: true }));
for (const m of MASCOTAS) if (!m.item_id && m.id !== pets.FREE_PET) fail(`la mascota ${m.id} no tiene ítem (solo la de regalo puede no tenerlo)`);
const mascotaIds = unique(MASCOTAS, (r) => r.id, 'mascotas');
refs(MASCOTAS, 'rareza_id', rarezaIds, 'mascotas');

// ---- una tabla por tipo de poder o cosmético (id corto del código; nombre, precio y rareza en items)
const perType = (tipo, ids, porDefecto) =>
  ids.map((id) => ({ id, item_id: itemIds.has(`${tipo}:${id}`) ? `${tipo}:${id}` : null, por_defecto: id === porDefecto }));
const ESPECIALES = perType('smash', smash.SMASH_POWERS.map((d) => d.id), smash.smashPowerOf(undefined));
const ULTIS = perType('inferno', inf.INFERNO_POWERS.map((d) => d.id), inf.infernoPowerOf(undefined));
const EFECTOS_CARGA = perType('charge', chargeFx.CHARGE_FX.map((d) => d.id), chargeFx.chargeFxOf(undefined));
const ESTILOS_PELOTA = perType('style', ITEMS.filter((i) => i.tipo === 'style').map((i) => i.id.slice('style:'.length)), player.newPlayer().equipped.style);
const COLORES = perType('color', colors.CHAR_COLOR_LIST.map((c) => c.id), colors.charColorOf(undefined));
const ESTILOS_ZONA = perType('zone', zone.ZONE_SKIN_IDS, 'electric');
const DEFENSIVOS = def.DEFENSIVE_POWERS.map((d) => ({
  id: d.id,
  item_id: `defensive:${d.id}`,
  mascota_id: d.pet ?? null,
  por_defecto: d.id === def.defensivePowerOf(undefined),
}));
for (const [name, rows] of Object.entries({ especiales: ESPECIALES, ultis: ULTIS, efectos_carga: EFECTOS_CARGA, estilos_pelota: ESTILOS_PELOTA, defensivos: DEFENSIVOS })) {
  for (const r of rows) if (!r.item_id) fail(`${name}.${r.id} sin ítem`);
  if (rows.filter((r) => r.por_defecto).length !== 1) fail(`${name}: debe haber un solo por_defecto`);
  unique(rows, (r) => r.id, name);
  refs(rows, 'item_id', itemIds, name);
}
refs(DEFENSIVOS, 'mascota_id', mascotaIds, 'defensivos');
for (const p of MASCOTAS) if (!DEFENSIVOS.some((d) => d.mascota_id === p.id)) fail(`la mascota ${p.id} no tiene DEFENSIVO`);
if (ESTILOS_ZONA.filter((r) => r.por_defecto).length !== 1 || COLORES.filter((r) => r.por_defecto).length !== 1) fail('zona o color sin un único por_defecto');
const colorIds = unique(COLORES, (r) => r.id, 'colores_personaje');

// ---- ligas (1v1 Ranked y 2v2) y su economía por modo
const RANKED = rankedCfg.RANKED;
const L2 = l2v2.LEAGUE_2V2;
const LIGAS = ranks.RANKS.map((r) => ({ id: r.id, nombre: r.name, orden: r.tier }));
const ligaIds = unique(LIGAS, (r) => r.id, 'ligas');
if (rankedCfg.LEAGUE_ORDER.some((id) => !ligaIds.has(id))) fail('LEAGUE_ORDER con una liga sin fila');
const rays1v1 = Number(grab(read('domain/ranked.ts'), /rays: eligible \? (\d+) : 0/, 'los Rayos de la semanal 1v1'));
// 1v1: la ENTRADA se paga al empezar y el premio la incluye (gana 2x). 2v2: no se paga entrada; cada resultado suma o resta MONEDAS 2V2
// (iguales en todas las ligas: configuracion.monedas_2v2_partido), así que entrada / premio_victoria quedan en null. Las apuestas x1 / x2
// también son iguales en todas las ligas (configuracion.ranked y monedas_2v2_partido).
const LIGAS_ECONOMIA = [
  ...rankedCfg.LEAGUE_ORDER.map((id) => {
    const l = RANKED.leagues[id];
    return {
      liga_id: id,
      modo: '1v1',
      entrada: l.entry,
      premio_victoria: l.entry * RANKED.prizeMult,
      meta_semanal: l.target,
      premio_semanal_monedas: l.weekly.coins,
      premio_semanal_dinero: l.weekly.cash,
      premio_semanal_rayos: rays1v1,
      requisito_victorias: RANKED.minWinsForReward,
      desciende_a: l.demoteTo ?? fail(`la liga 1v1 ${id} no dice a qué liga desciende`),
    };
  }),
  ...rankedCfg.LEAGUE_ORDER.map((id) => {
    const l = L2.leagues[id];
    return {
      liga_id: id,
      modo: '2v2',
      entrada: null,
      premio_victoria: null,
      meta_semanal: l.target,
      premio_semanal_monedas: l.weekly.coins,
      premio_semanal_dinero: l.weekly.cash,
      premio_semanal_rayos: L2.rays,
      requisito_victorias: L2.minWinsForReward,
      desciende_a: null,
    };
  }),
];
refs(LIGAS_ECONOMIA, 'desciende_a', ligaIds, 'ligas_economia');
const LIGAS_PREMIOS_POSICION = RANKED.positionPrizes.map((p) => ({ modo: '1v1', hasta_posicion: p.upTo, etiqueta: p.label, monedas: p.coins, dinero: p.cash }));
unique(LIGAS_PREMIOS_POSICION, (r) => `${r.modo}/${r.hasta_posicion}`, 'ligas_premios_posicion');
if (rankedCfg.validateRankedConfig().length) fail(`rankedConfig inválido: ${rankedCfg.validateRankedConfig().join(', ')}`);
const MARCOS = [
  ...frames.FRAME_IDS.map((id) => ({ id, liga_id: id, modo: '1v1' })),
  ...frames.FRAME_IDS.map((id) => ({ id: `2v2:${id}`, liga_id: id, modo: '2v2' })),
];
unique(MARCOS, (r) => r.id, 'marcos_perfil');
refs(MARCOS, 'liga_id', ligaIds, 'marcos_perfil');

// ---- niveles de la cuenta (EXP para subir y regalos del tutorial al llegar)
const NIVELES = range(1, cfg.MAX_LEVEL).map((n) => {
  const gifts = tutorial.TUTORIAL_GIFTS.filter((g) => g.level === n);
  if (gifts.length > 1) fail(`el nivel ${n} tiene más de un regalo: falta una tabla para eso`);
  return { nivel: n, xp_necesaria: n < cfg.MAX_LEVEL ? cfg.xpToNext(n) : null, premio_monedas: 0, premio_dinero: 0, premio_item_id: gifts[0]?.item ?? null };
});
refs(NIVELES, 'premio_item_id', itemIds, 'niveles');
const DESBLOQUEOS = [
  ...Object.entries(unlocks.UNLOCK_LEVEL).map(([id, nivel]) => ({ id, nivel })),
  { id: 'ranked', nivel: RANKED.unlockLevel },
  { id: 'mastery', nivel: M.unlockLevel },
  { id: 'eventos', nivel: ev.EVENTOS.unlockLevel },
];
unique(DESBLOQUEOS, (r) => r.id, 'desbloqueos');

// ---- misiones (las del partido y las del tutorial) y qué misiones trae cada nivel del tutorial
const levelLists = range(1, cfg.MAX_LEVEL).map((n) => [n, tmissions.tutorialMissionsFor(n)]).filter(([, l]) => l);
const usedTutorial = new Set(levelLists.flatMap(([, l]) => l));
const matchIds = missions.MISSIONS.map((m) => m.id);
const missionIds = [...new Set([...matchIds, ...usedTutorial, ...Object.keys(tmissions.TUTORIAL_MISSION_DEFS)])];
const MISIONES = missionIds.map((id) => {
  const d = missions.missionDef(id) ?? fail(`misión sin definición ${id}`);
  const partido = matchIds.includes(id);
  return { id, titulo: d.title, monedas: d.coins, tipo: partido ? 'partido' : 'tutorial', activa: partido || usedTutorial.has(id) };
});
const misionIds = unique(MISIONES, (r) => r.id, 'misiones');
const MISIONES_NIVELES = levelLists.flatMap(([n, l]) => l.map((id, i) => ({ nivel: n, orden: i + 1, mision_id: id, obligatoria: tmissions.TUTORIAL_REQUIRED_LEVELS.has(n) })));
unique(MISIONES_NIVELES, (r) => `${r.nivel}/${r.mision_id}`, 'misiones_tutorial_niveles');
refs(MISIONES_NIVELES, 'mision_id', misionIds, 'misiones_tutorial_niveles');

// ---- eventos (botón TORNEO): mapas y retos
const E = ev.EVENTOS;
const EVENTOS = E.maps.map((m) => ({ id: m.id, nombre: m.name, descripcion: m.desc, inicio: null, fin: null, activo: true }));
const activeRetos = new Set(ev.activeRetos().map((r) => r.id));
const RETOS = E.retos.map((r, i) => ({
  id: r.id,
  evento_id: null,
  titulo: r.name,
  descripcion: r.desc,
  consejo: r.tip,
  requiere: r.needs ?? null,
  meta: r.id === 'noLava' ? E.noLavaHits : 1,
  premio_tipo: E.rewards.enabled ? E.rewards.perReto.kind : null,
  premio_cantidad: E.rewards.enabled ? E.rewards.perReto.amount : 0,
  premio_item_id: null,
  orden: i + 1,
  activo: activeRetos.has(r.id),
}));
unique(EVENTOS, (r) => r.id, 'eventos');
unique(RETOS, (r) => r.id, 'eventos_retos');

// ---- Pase de temporada (igual para todos). El nivel 0 es el regalo de BIENVENIDA (no cuenta como nivel)
const [py, pm] = S.month.split('-').map(Number);
const mes = `${S.month}-01`;
const mesSiguiente = pm === 12 ? `${py + 1}-01-01` : `${py}-${String(pm + 1).padStart(2, '0')}-01`;
const TEMPORADAS = [{
  id: S.id,
  nombre: S.name,
  mes,
  inicio: raw(`timestamptz '${mes} 00:00:00 America/Santiago'`),
  fin: raw(`timestamptz '${mesSiguiente} 00:00:00 America/Santiago'`),
  xp_por_nivel: S.xpPerTier,
  niveles: S.tiers.length,
  duplicado_dinero: S.duplicateCash,
  activa: true,
}];
const recompensa = (nivel, linea, r) => {
  const base = { temporada_id: S.id, nivel, linea, tipo: r.kind, cantidad: 0, item_id: null, personaje_id: null, sorpresa_categoria: null, sorpresa_legendaria: false, sorpresa_primero_item_id: null };
  switch (r.kind) {
    case 'cash':
    case 'coins':
    case 'coins2v2':
    case 'rays':
      return { ...base, cantidad: r.amount };
    case 'chest':
      return base;
    case 'item':
      return { ...base, item_id: r.item };
    case 'character':
      if (r.style || r.color) fail(`el personaje del Pase (nivel ${nivel}) trae estilo o color: falta una columna para eso`);
      return { ...base, personaje_id: r.skin };
    case 'mystery':
      return { ...base, sorpresa_categoria: r.cat, sorpresa_legendaria: !!r.legend, sorpresa_primero_item_id: r.first?.item ?? null };
    default:
      return fail(`premio del Pase desconocido: ${r.kind}`);
  }
};
const RECOMPENSAS = [
  recompensa(0, LINEAS.free, S.welcome.free),
  recompensa(0, LINEAS.prem, S.welcome.prem),
  ...S.tiers.flatMap((t, i) => [recompensa(i + 1, LINEAS.free, t.free), recompensa(i + 1, LINEAS.prem, t.prem)]),
];
unique(RECOMPENSAS, (r) => `${r.nivel}/${r.linea}`, 'pase_recompensas');
refs(RECOMPENSAS, 'item_id', itemIds, 'pase_recompensas');
refs(RECOMPENSAS, 'personaje_id', personajeIds, 'pase_recompensas');
refs(RECOMPENSAS, 'sorpresa_primero_item_id', itemIds, 'pase_recompensas');

// ---- ruleta diaria (10 sectores; el nivel de la ruleta solo sube los premios: va en configuracion)
const W = wheel.WHEEL;
if (wheel.validateWheelConfig().length) fail(`ruleta inválida: ${wheel.validateWheelConfig().join(', ')}`);
const RULETA = W.slots.map((s, i) => ({
  id: s.id,
  etiqueta: s.label,
  tipo: s.prize.kind,
  cantidad: s.prize.amount ?? 0,
  opciones: s.prize.kind === 'epic' ? json(s.prize.options.map((o) => ({ tipo: o.kind, cantidad: o.amount, peso: o.weight }))) : null,
  peso: s.weight,
  rareza: s.rarity,
  orden: i + 1,
}));
unique(RULETA, (r) => r.id, 'ruleta_premios');

// ---- cofre evolutivo (normal, especial, épico) y los cosméticos del ÉPICO (el primero que no tengas)
const C = chest.CHEST;
const COFRES = C.rewards.map((r, nivel) => ({ nivel, nombre: C.names[nivel], horas_apertura: C.unlockMs / 3_600_000, monedas: r.coins, xp: r.xp, dinero: r.cash }));
const COFRES_PREMIOS = C.epicItems.map((it, i) => ({ cofre_nivel: 2, item_id: it.id, orden: i + 1 }));
refs(COFRES_PREMIOS, 'item_id', itemIds, 'cofres_premios');

// ---- premio diario (calendario semanal: 1 = lunes … 7 = domingo)
const LOGIN = login.LOGIN.rewards.map((r, i) => ({ dia: i + 1, monedas: r.coins, monedas_2v2: r.coins2v2 ?? 0, dinero: r.cash, item_id: null }));
if (LOGIN.length !== 7) fail('el premio diario debe tener 7 días');

// ---- maestría (premios por nivel; el 5 es una reacción SORPRESA y el 10 el estilo DORADO del personaje)
const MAESTRIA = range(1, M.maxLevel).map((n) => {
  const r = passives.masteryReward(n);
  return {
    nivel: n,
    puntos_necesarios: passives.MASTERY_THRESHOLDS[n - 1],
    monedas: r.coins,
    monedas_2v2: r.coins2v2,
    dinero: r.cash,
    sorpresa: r.mystery,
    color_id: n === passives.MASTERY_STYLE.level ? passives.MASTERY_STYLE.color : null,
  };
});
refs(MAESTRIA, 'color_id', colorIds, 'maestria_premios');
// (15-12-2026, usuario) EVOLUCIÓN DEL DEFENSIVO: los 5 niveles (usos que pide cada uno, EXP y dinero al cobrar; el 5 activa la evolución)
const DEFENSIVO_EVOLUCION = range(1, defEvo.DEF_EVO.levels).map((n) => ({
  nivel: n,
  usos_nivel: defEvo.DEF_EVO.usesPerLevel[n - 1],
  usos_acumulados: defEvo.DEF_EVO_TOTALS[n - 1],
  xp: defEvo.DEF_EVO.xp[n - 1],
  dinero: defEvo.DEF_EVO.cash[n] ?? 0,
  da_evolucion: n === defEvo.DEF_EVO.levels,
}));

// ---- rotación de la Tienda y regalos
const ROTACION = Object.entries(rot.ROTATION).map(([tipo, r]) => ({
  tipo,
  horas: r.hours,
  cantidad: r.show ?? rot.ROTATION_SHOW,
  item_fijo_id: r.fixed ?? null,
  siempre_contador: !!r.alwaysTimer,
  precio_cambio: rot.REROLL_PRICE,
}));
refs(ROTACION, 'item_fijo_id', itemIds, 'tienda_rotacion');
const REGALOS_AMIGOS = friends.FRIEND_GIFT_OPTIONS.map((o) => ({ tipo: o.kind, cantidad: o.amount, peso: o.weight }));
unique(REGALOS_AMIGOS, (r) => `${r.tipo}/${r.cantidad}`, 'regalos_amigos_opciones');
const REGALO_TIENDA = shopGift.SHOP_GIFT.options.map((o) => ({ tipo: o.kind, cantidad: o.amount, peso: o.weight }));
unique(REGALO_TIENDA, (r) => `${r.tipo}/${r.cantidad}`, 'tienda_regalo_opciones');

// ---- dinero real: paquetes de DINERO y productos de Google Play / App Store (MISMO id en las dos consolas)
const PAQUETES = shop.CASH_PACKS.map((p, i) => ({ id: p.id, nombre: p.name, dinero: p.cash, cinta: p.tag ?? null, orden: i + 1, activo: true }));
const paqueteIds = unique(PAQUETES, (r) => r.id, 'paquetes_dinero');
const productoId = (id) => id.toLowerCase().replace(/[:-]/g, '_');
const TIPO_PRODUCTO = { mascota: 'Mascota', skin: 'Personaje', style: 'Efecto de pelota', inferno: 'Ulti', smash: 'Especial', defensive: 'Defensivo', charge: 'Cargando golpe', zone: 'Estilo de zona', emote: 'Reacción', color: 'Estilo de color' };
const DEFS = { inferno: inf.INFERNO_POWERS, smash: smash.SMASH_POWERS, defensive: def.DEFENSIVE_POWERS, charge: chargeFx.CHARGE_FX };
const descripcionDe = (it) => {
  const [k, id] = it.id.split(':');
  if (k === 'zone') return blurbs.shopBlurb(k, id, zone.ZONE_SKINS[id].desc);
  if (DEFS[k]) return blurbs.shopBlurb(k, id, DEFS[k].find((d) => d.id === id).desc);
  if (k === 'skin') return `Personaje jugable · ${cap(passives.passiveOf(id)?.name ?? fail(`personaje sin pasiva ${id}`))}`;
  if (k === 'style') return 'Estela para tus golpes';
  if (k === 'emote') return 'Reacción legendaria animada';
  if (k === 'mascota') return 'Mascota que te acompaña';
  return fail(`sin descripción de producto para ${it.id}`);
};
const REBAJA = '_rebaja';
const OFERTA = '_oferta';
const PRODUCTOS = [];
const addProducto = (p) =>
  PRODUCTOS.push({ id: p.id, tipo_tienda: p.tipo_tienda, entrega: p.entrega, variante: p.variante ?? 'normal', item_id: p.item_id ?? null, paquete_id: p.paquete_id ?? null, temporada_id: p.temporada_id ?? null, nombre: p.nombre, descripcion: p.descripcion, precio_clp: p.precio_clp, en_google: false, en_apple: false, activo: p.activo });
for (const it of ITEMS.filter((i) => i.precio_clp !== null)) {
  const base = { tipo_tienda: 'no_consumible', entrega: 'item', item_id: it.id, nombre: `${TIPO_PRODUCTO[it.tipo]} ${it.nombre}`, activo: it.disponible && it.activo };
  addProducto({ ...base, id: productoId(it.id), descripcion: descripcionDe(it), precio_clp: it.precio_clp });
  // (03-12-2026, usuario) el personaje cuesta menos si ya tienes otro con su misma pasiva: otro precio = otro producto en las tiendas
  if (it.tipo === 'skin') addProducto({ ...base, id: productoId(it.id) + REBAJA, variante: 'rebaja', nombre: `${base.nombre} (rebaja)`, descripcion: 'Rebaja: ya tienes otro con su pasiva', precio_clp: shop.CHARACTER_CLP_SAME });
  // (09-12-2026, usuario) la REBAJA −30 % de la Tienda con dinero real (ULTI, ZONA y EFECTO PELOTA; nunca un legendario): otro precio = otro
  // producto, al precio terminado en 90 que muestra la app (shopRotation.offerClp)
  if (it.admite_descuento) {
    const nombre = `${base.nombre} (oferta)`.length <= 30 ? `${base.nombre} (oferta)` : `${it.nombre} (oferta)`;
    addProducto({ ...base, id: productoId(it.id) + OFERTA, variante: 'oferta', nombre, descripcion: `Oferta -${rot.OFFER_DISCOUNT} %: ${descripcionDe(it)}`, precio_clp: rot.offerClp(it.precio_clp) });
  }
}
for (const p of shop.CASH_PACKS) {
  addProducto({ id: productoId(p.id), tipo_tienda: 'consumible', entrega: 'paquete_dinero', paquete_id: p.id, nombre: `${p.name} (${p.cash} de dinero)`, descripcion: `${p.cash} de dinero para la Tienda`, precio_clp: p.clp, activo: true });
}
const pasePrecio = Number(String(S.premiumRealPrice).replace(/\D/g, '')) || fail('precio del Pase Premium ilegible');
addProducto({ id: `pase_${S.id.toLowerCase()}`, tipo_tienda: 'no_consumible', entrega: 'pase_premium', temporada_id: S.id, nombre: `Pase Premium · ${cap(S.name)}`, descripcion: 'Línea premium del Pase de temporada', precio_clp: pasePrecio, activo: true });
addProducto({ id: 'cambio_nombre', tipo_tienda: 'consumible', entrega: 'cambio_nombre', nombre: 'Cambio de nombre', descripcion: 'Cambia tu nombre de usuario', precio_clp: shop.RENAME_PRICE.clp, activo: true });
unique(PRODUCTOS, (r) => r.id, 'productos_tienda');
refs(PRODUCTOS, 'item_id', itemIds, 'productos_tienda');
refs(PRODUCTOS, 'paquete_id', paqueteIds, 'productos_tienda');
const warnings = [];
for (const p of PRODUCTOS) {
  if (!/^[a-z0-9][a-z0-9_.]*$/.test(p.id)) fail(`id de producto no válido para las tiendas: ${p.id}`);
  if (p.nombre.length > 30) warnings.push(`nombre de producto de más de 30 letras: ${p.id} "${p.nombre}"`);
  if (p.descripcion.length > 45) warnings.push(`descripción de producto de más de 45 letras: ${p.id} "${p.descripcion}"`);
}

// ---- configuración general (valores que el servidor usa y se cambian sin publicar la app)
const shopCatalogSrc = read('domain/shopCatalog.ts');
const dailyWheelSrc = read('domain/dailyWheel.ts');
const friendsStoreSrc = readFileSync(resolve(HERE, '../../backend/src/friends/friendsStore.ts'), 'utf8');
const giftColors = grab(dailyWheelSrc, /const GIFT_COLORS: CharColorId\[\] = \[([^\]]+)\]/, 'GIFT_COLORS').split(',').map((s) => s.trim().replace(/'/g, ''));
/** premio del código ({ coins, coins2v2, cash, xp }) con los nombres de la BD */
const PREMIO_ES = { coins: 'monedas', coins2v2: 'monedas_2v2', cash: 'dinero', xp: 'xp' };
const enEspanol = (premio, what) =>
  Object.fromEntries(Object.entries(premio).map(([k, v]) => [PREMIO_ES[k] ?? fail(`${what}: campo de premio desconocido ${k}`), v]));
const friendsMax = (k) => Number(grab(friendsStoreSrc, new RegExp(`export const FRIENDS = \\{[^}]*\\b${k}: (\\d+)`), `FRIENDS.${k}`));
const CONFIG = [
  ['reinicio_diario', { zona_horaria: W.timeZone, hora: W.resetHour, minuto: W.resetMinute }, 'Corte del día del juego (ruleta, premio diario, Tienda, semanas): 23:59 hora de Chile.'],
  ['progresion', { nivel_maximo: cfg.MAX_LEVEL, xp_victoria: cfg.XP_WIN, xp_derrota: cfg.XP_LOSS, xp_rendicion: cfg.XP_SURRENDER, monedas_victoria: cfg.COINS_WIN, monedas_derrota: cfg.COINS_LOSS, monedas_rendicion: cfg.COINS_SURRENDER }, 'EXP y monedas por partido 1v1 (la EXP de cada nivel está en niveles).'],
  ['monedas_2v2_partido', { victoria: coins2v2.COINS_2V2.win, derrota: coins2v2.COINS_2V2.loss, rendicion: coins2v2.COINS_2V2.surrender, apuestas: [...coins2v2.BETS_2V2] }, 'MONEDAS 2V2 que suma o resta cada partido 2v2 (por la apuesta x1 / x2).'],
  ['cuenta_nueva', { items: player.STARTER_ITEMS, monedas: player.STARTING_COINS, dinero: 0 }, 'Con qué empieza una cuenta nueva (más el personaje que elige al empezar: skin:<id>).'],
  ['nombre_usuario', { largo_min: USERNAME.min, largo_max: USERNAME.max }, 'Largo permitido del nombre de usuario.'],
  ['cambio_nombre', { precio_dinero: shop.RENAME_PRICE.cash, precio_clp: shop.RENAME_PRICE.clp, producto_id: 'cambio_nombre' }, 'Precio de cambiar el nombre de usuario.'],
  ['personaje_misma_pasiva', { precio_dinero: shop.CHARACTER_PRICE_SAME, precio_clp: shop.CHARACTER_CLP_SAME, sufijo_producto: REBAJA }, 'Precio rebajado de un PERSONAJE si ya tienes otro con su misma pasiva (producto <id>_rebaja).'],
  ['tienda', {
    descuento_oferta_pct: rot.OFFER_DISCOUNT,
    efectos_pelota_con_oferta: rot.STYLE_OFFERS,
    sufijo_producto_oferta: OFERTA,
    defensivos_tutorial: shop.TUTORIAL_DEFENSIVES,
    precio_tutorial: shop.TUTORIAL_PRICE,
    solo_defensivos_tutorial_hasta_nivel: shop.TUTORIAL_SHOP_UNTIL,
    precio_tutorial_nivel_menor_a: Number(grab(shopCatalogSrc, /level < (\d+) && TUTORIAL_DEFENSIVES/, 'el nivel del precio de tutorial')),
    reaccion_legendaria_clp: shop.LEGENDARY_EMOTE_CLP,
  }, 'Tienda: rebaja de las ofertas (solo ítems con items.admite_descuento, nunca legendarios; con dinero real se cobra el producto <id>_oferta, a un precio terminado en 90), defensivos baratos del tutorial y precio de las reacciones legendarias.'],
  ['ruleta', {
    por_dia: W.perDay,
    duplicado_monedas: W.duplicateCoins,
    toques_max: W.tiers.maxTaps,
    subir_nivel_puntos_basicos: W.tiers.upgrade,
    bonus_pct: W.tiers.bonusPct,
    regalo: { tipos: ['style', 'charge'], rareza: 'especial', colores: giftColors },
  }, 'Ruleta diaria: giros por día, niveles (normal / gold / epic) y la caja de regalo del sector ESPECIAL.'],
  ['cofre', { monedas_si_ya_epico: C.maxedCoins }, 'Cofre evolutivo: monedas si sale con el cofre ya ÉPICO.'],
  ['ranked', {
    premio_mult: RANKED.prizeMult,
    apuestas: [...RANKED.bets],
    bono_rendicion: RANKED.forfeitBonus,
    tamano_tabla: RANKED.tableSize,
    descenso_mensual: RANKED.monthlyDemotion,
    bots_cuentan_para_premios: false,
    cofre_semanal_dinero: { ...rankedCfg.WEEKLY_CHEST_CASH },
  }, 'Ranked 1v1 (entrada y premio de cada liga en ligas_economia) y liga 2v2: apuestas x1 / x2, tabla de 100, cofre de fin de semana (dinero al azar), descenso mensual en pausa. Con servidor los bots no quitan premios por posición (D7).'],
  ['modo_riesgo', { duracion_min: risk.RISK_MODE.durationMs / 60_000, multiplicador: risk.RISK_MODE.multiplier, dia: 'lunes' }, 'MODO RIESGO x2: una vez por semana, los lunes.'],
  ['maestria', {
    desde_nivel_cuenta: M.unlockLevel,
    nivel_maximo: M.maxLevel,
    valor_por_nivel: M.pctPerLevel,
    sorpresa_reacciones: [...passives.MASTERY_MYSTERY_EMOTES],
    sorpresa_duplicado_dinero: passives.MASTERY_MYSTERY_DUP_CASH,
  }, 'Maestrías: +1 % de pasiva por nivel; reacciones posibles en la SORPRESA del nivel 5.'],
  ['defensivo_evolucion', { carga_partido: defEvo.DEF_EVO.matchCharge, tope_usos_partido: defEvo.DEF_EVO.matchUseCap }, 'EVOLUCIÓN DEL DEFENSIVO: defensivos usados en un partido para cargar la evolución y tope de usos que cuenta un partido.'],
  ['premio_diario', { primer_premio: enEspanol(login.TUTORIAL_LOGIN_REWARD, 'TUTORIAL_LOGIN_REWARD') }, 'El PRIMER premio diario (guía del nivel 3) es siempre este.'],
  ['apuesta_tutorial', { desde_nivel: tutorialMatch.TUTORIAL_BET.fromLevel, entrada: tutorialMatch.TUTORIAL_BET.entry, premio: tutorialMatch.TUTORIAL_BET.prize }, 'Apuesta de los partidos del tutorial.'],
  ['mascotas', { liga_desbloqueo: pets.PETS_UNLOCK_LEAGUE }, 'Las MASCOTAS se abren al llegar a esta liga (1v1 o 2v2).'],
  ['amigos', {
    maximo: friendsMax('maxFriends'),
    regalos_max: friendsMax('maxGifts'),
    solicitudes_max: friendsMax('maxRequests'),
    regalo_cada_horas: Number(grab(read('domain/friends.ts'), /FRIEND_GIFT_COOLDOWN_MS = (\d+) \* 60 \* 60_000/, 'FRIEND_GIFT_COOLDOWN_MS')),
  }, 'Amigos: tope de la lista, de regalos y de solicitudes; un regalo por amigo cada 24 h.'],
  ['eventos', {
    tiebreak: E.tiebreak,
    nivel_bot: E.rivalLevel,
    lava: E.lava,
    giro: E.flip,
    consejos_resumen: E.summaryTips,
  }, 'EVENTOS (TORNEO): reglas del tiebreak y de la lava (misma forma que EVENTOS en domain/eventosConfig.ts).'],
].map(([clave, valor, descripcion]) => ({ clave, valor: json(valor), descripcion }));
unique(CONFIG, (r) => r.clave, 'configuracion');

// atributos de ZONA por personaje: columnas de usuarios_personajes
const ZONA_COLS = { strength: 'zona_fuerza', speed: 'zona_velocidad', precision: 'zona_precision', agility: 'zona_agilidad', resistance: 'zona_resistencia' };
if (zoneProgress.ZONE_STAT_KEYS.length !== 5 || zoneProgress.ZONE_STAT_KEYS.some((k) => !ZONA_COLS[k])) fail('los atributos de ZONA cambiaron: revisar usuarios_personajes');

// ================================================================ TABLAS (en orden de dependencias)
const INITIAL = ranks.INITIAL_RANK;
const POS_MAX = emotes.MAX_EQUIPPED_EMOTES - 1;
const U = 'uuid not null references public.usuarios(id) on delete cascade';
const ITEM_TIPO_CHECK = `check (tipo in (${inList(ITEM_TIPOS)}))`;

const DDL = `
-- ================================================================ 1. CUENTA E INICIO DE SESIÓN
create sequence if not exists public.usuarios_numero_seq start with 111;

create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default '' check (char_length(nombre) <= 32),
  numero integer not null unique default nextval('public.usuarios_numero_seq'),
  nivel integer not null default 1 check (nivel >= 1),
  xp integer not null default 0 check (xp >= 0),
  monedas integer not null default ${player.STARTING_COINS} check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  regalo_tienda_dia date,
  onboarding_listo boolean not null default false,
  mascotas_desbloqueadas boolean not null default false,
  pais text check (char_length(pais) <= 60),
  pais_codigo text check (pais_codigo ~ '^[A-Z]{2}$'),
  plataforma text check (plataforma in (${inList(PLATAFORMAS)})),
  creado_en timestamptz not null default now(),
  ultimo_acceso timestamptz not null default now()
);
alter sequence public.usuarios_numero_seq owned by public.usuarios.numero;

create table if not exists public.usuarios_identidades (
  id uuid primary key default gen_random_uuid(),
  usuario_id ${U},
  proveedor text not null check (proveedor in ('playgames', 'facebook', 'google', 'apple', 'guest')),
  proveedor_uid text not null,
  email text,
  vinculado_en timestamptz not null default now(),
  unique (proveedor, proveedor_uid)
);
create index if not exists usuarios_identidades_usuario_idx on public.usuarios_identidades (usuario_id);

create table if not exists public.sesiones (
  id uuid primary key default gen_random_uuid(),
  usuario_id ${U},
  token_hash text not null unique,
  dispositivo text,
  creada_en timestamptz not null default now(),
  vence_en timestamptz not null,
  revocada_en timestamptz,
  ultimo_uso timestamptz not null default now()
);
create index if not exists sesiones_usuario_idx on public.sesiones (usuario_id);
create index if not exists sesiones_vence_idx on public.sesiones (vence_en);

-- ================================================================ 2. CATÁLOGO DEL JUEGO (clave = id fijo del código)
create table if not exists public.rarezas (
  id text primary key,
  nombre text not null,
  orden integer not null
);

create table if not exists public.personajes_pasivas (
  id text primary key,
  nombre text not null,
  descripcion text not null,
  combo text not null,
  valor_min numeric(5,3) not null,
  valor_max numeric(5,3) not null
);

create table if not exists public.personajes (
  id text primary key,
  nombre text not null,
  pasiva_id text references public.personajes_pasivas(id),
  jugable boolean not null default true,
  activo boolean not null default true
);

create table if not exists public.items (
  id text primary key,
  tipo text not null ${ITEM_TIPO_CHECK},
  nombre text not null,
  rareza_id text references public.rarezas(id),
  personaje_id text references public.personajes(id),
  precio_dinero integer check (precio_dinero >= 0),
  precio_clp integer check (precio_clp >= 0),
  nivel_minimo integer not null default 1 check (nivel_minimo >= 1),
  solo_dinero_real boolean not null default false,
  solo_mascotas boolean not null default false,
  en_rotacion boolean not null default false,
  admite_descuento boolean not null default false,
  disponible boolean not null default false,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now(),
  check (not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis')))
);
create index if not exists items_tipo_idx on public.items (tipo);

create table if not exists public.mascotas (
  id text primary key,
  nombre text not null,
  rareza_id text references public.rarezas(id),
  item_id text unique references public.items(id),
  activo boolean not null default true
);

create table if not exists public.especiales (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.defensivos (
  id text primary key,
  item_id text unique references public.items(id),
  mascota_id text references public.mascotas(id),
  por_defecto boolean not null default false
);

create table if not exists public.ultis (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.efectos_carga (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.estilos_pelota (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.colores_personaje (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.estilos_zona (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.ligas (
  id text primary key,
  nombre text not null,
  orden integer not null unique
);

create table if not exists public.ligas_economia (
  liga_id text not null references public.ligas(id),
  modo text not null check (modo in ('1v1', '2v2')),
  entrada integer check (entrada >= 0),
  premio_victoria integer check (premio_victoria >= 0),
  meta_semanal integer check (meta_semanal > 0),
  premio_semanal_monedas integer not null default 0 check (premio_semanal_monedas >= 0),
  premio_semanal_dinero integer not null default 0 check (premio_semanal_dinero >= 0),
  premio_semanal_rayos integer not null default 0 check (premio_semanal_rayos >= 0),
  requisito_victorias integer not null default 0 check (requisito_victorias >= 0),
  desciende_a text references public.ligas(id),
  primary key (liga_id, modo),
  check ((modo = '1v1') = (entrada is not null and premio_victoria is not null))
);

create table if not exists public.ligas_premios_posicion (
  modo text not null check (modo in ('1v1', '2v2')),
  hasta_posicion integer not null check (hasta_posicion >= 1),
  etiqueta text not null,
  monedas integer not null default 0 check (monedas >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  primary key (modo, hasta_posicion)
);

create table if not exists public.marcos_perfil (
  id text primary key,
  liga_id text not null references public.ligas(id),
  modo text not null check (modo in ('1v1', '2v2')),
  unique (liga_id, modo)
);

create table if not exists public.niveles (
  nivel integer primary key check (nivel >= 1),
  xp_necesaria integer check (xp_necesaria > 0),
  premio_monedas integer not null default 0 check (premio_monedas >= 0),
  premio_dinero integer not null default 0 check (premio_dinero >= 0),
  premio_item_id text references public.items(id)
);

create table if not exists public.desbloqueos (
  id text primary key,
  nivel integer not null check (nivel >= 0)
);

create table if not exists public.misiones (
  id text primary key,
  titulo text not null,
  monedas integer not null check (monedas >= 0),
  tipo text not null check (tipo in ('partido', 'tutorial')),
  activa boolean not null default true
);

create table if not exists public.misiones_tutorial_niveles (
  nivel integer not null check (nivel >= 1),
  orden integer not null check (orden >= 1),
  mision_id text not null references public.misiones(id),
  obligatoria boolean not null default false,
  primary key (nivel, orden),
  unique (nivel, mision_id)
);

create table if not exists public.eventos (
  id text primary key,
  nombre text not null,
  descripcion text,
  inicio timestamptz,
  fin timestamptz,
  activo boolean not null default true,
  check (inicio is null or fin is null or fin > inicio)
);

create table if not exists public.eventos_retos (
  id text primary key,
  evento_id text references public.eventos(id),
  titulo text not null,
  descripcion text,
  consejo text,
  requiere text check (requiere in ('tiles', 'puddles', 'lava', 'flip')),
  meta integer not null default 1 check (meta >= 1),
  premio_tipo text check (premio_tipo in ('coins', 'coins2v2', 'xp', 'cash', 'item')),
  premio_cantidad integer not null default 0 check (premio_cantidad >= 0),
  premio_item_id text references public.items(id),
  orden integer not null,
  activo boolean not null default true
);

create table if not exists public.pase_temporadas (
  id text primary key,
  nombre text not null,
  mes date not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  xp_por_nivel integer not null check (xp_por_nivel > 0),
  niveles integer not null check (niveles > 0),
  duplicado_dinero integer not null default 0 check (duplicado_dinero >= 0),
  activa boolean not null default false,
  check (fin > inicio)
);

create table if not exists public.pase_recompensas (
  temporada_id text not null references public.pase_temporadas(id),
  nivel integer not null check (nivel >= 0),
  linea text not null check (linea in ('gratis', 'premium')),
  tipo text not null check (tipo in ('cash', 'coins', 'coins2v2', 'rays', 'chest', 'item', 'character', 'mystery')),
  cantidad integer not null default 0 check (cantidad >= 0),
  item_id text references public.items(id),
  personaje_id text references public.personajes(id),
  sorpresa_categoria text check (sorpresa_categoria in ('charge', 'color', 'emote', 'style')),
  sorpresa_legendaria boolean not null default false,
  sorpresa_primero_item_id text references public.items(id),
  primary key (temporada_id, nivel, linea),
  check ((tipo = 'item') = (item_id is not null)),
  check ((tipo = 'character') = (personaje_id is not null)),
  check ((tipo = 'mystery') = (sorpresa_categoria is not null))
);

create table if not exists public.ruleta_premios (
  id text primary key,
  etiqueta text not null,
  tipo text not null check (tipo in ('cash', 'coins', 'coins2v2', 'xp', 'epic', 'cosmetic', 'chest')),
  cantidad integer not null default 0 check (cantidad >= 0),
  opciones jsonb,
  peso integer not null check (peso >= 0),
  rareza text not null check (rareza in ('common', 'uncommon', 'rare', 'epic', 'special')),
  orden integer not null
);

create table if not exists public.cofres (
  nivel integer primary key check (nivel between 0 and 2),
  nombre text not null,
  horas_apertura integer not null check (horas_apertura >= 0),
  monedas integer not null default 0 check (monedas >= 0),
  xp integer not null default 0 check (xp >= 0),
  dinero integer not null default 0 check (dinero >= 0)
);

create table if not exists public.cofres_premios (
  cofre_nivel integer not null references public.cofres(nivel),
  item_id text not null references public.items(id),
  orden integer not null,
  primary key (cofre_nivel, item_id)
);

create table if not exists public.login_diario_premios (
  dia integer primary key check (dia between 1 and 7),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  item_id text references public.items(id)
);

create table if not exists public.maestria_premios (
  nivel integer primary key check (nivel >= 1),
  puntos_necesarios integer not null check (puntos_necesarios >= 1),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  sorpresa boolean not null default false,
  color_id text references public.colores_personaje(id)
);

create table if not exists public.defensivo_evolucion_niveles (
  nivel integer primary key check (nivel >= 1),
  usos_nivel integer not null check (usos_nivel >= 1),
  usos_acumulados integer not null check (usos_acumulados >= 1),
  xp integer not null default 0 check (xp >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  da_evolucion boolean not null default false
);
create table if not exists public.tienda_rotacion (
  tipo text primary key ${ITEM_TIPO_CHECK},
  horas integer not null check (horas in (12, 24)),
  cantidad integer not null check (cantidad >= 1),
  item_fijo_id text references public.items(id),
  siempre_contador boolean not null default false,
  precio_cambio integer not null default 0 check (precio_cambio >= 0)
);

create table if not exists public.regalos_amigos_opciones (
  tipo text not null check (tipo in ('coins', 'coins2v2', 'xp', 'cash')),
  cantidad integer not null check (cantidad > 0),
  peso integer not null check (peso >= 0),
  primary key (tipo, cantidad)
);

create table if not exists public.tienda_regalo_opciones (
  tipo text not null check (tipo in ('coins', 'coins2v2', 'cash')),
  cantidad integer not null check (cantidad > 0),
  peso integer not null check (peso >= 0),
  primary key (tipo, cantidad)
);

create table if not exists public.paquetes_dinero (
  id text primary key,
  nombre text not null,
  dinero integer not null check (dinero > 0),
  cinta text check (cinta in ('popular', 'best')),
  orden integer not null,
  activo boolean not null default true
);

create table if not exists public.productos_tienda (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_.]*$'),
  tipo_tienda text not null check (tipo_tienda in ('consumible', 'no_consumible')),
  entrega text not null check (entrega in ('item', 'paquete_dinero', 'pase_premium', 'cambio_nombre')),
  variante text not null default 'normal' check (variante in ('normal', 'rebaja', 'oferta')),
  item_id text references public.items(id),
  paquete_id text references public.paquetes_dinero(id),
  temporada_id text references public.pase_temporadas(id),
  nombre text not null,
  descripcion text,
  precio_clp integer not null check (precio_clp > 0),
  en_google boolean not null default false,
  en_apple boolean not null default false,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now(),
  check ((entrega = 'item') = (item_id is not null)),
  check ((entrega = 'paquete_dinero') = (paquete_id is not null)),
  check ((entrega = 'pase_premium') = (temporada_id is not null)),
  check (variante = 'normal' or entrega = 'item'),
  unique (item_id, variante)
);

create table if not exists public.configuracion (
  clave text primary key,
  valor jsonb not null,
  descripcion text,
  actualizado_en timestamptz not null default now()
);

-- ================================================================ 3. PROGRESO DE CADA USUARIO
create table if not exists public.usuarios_items (
  usuario_id ${U},
  item_id text not null references public.items(id),
  origen text not null check (origen in ('inicio', 'tienda', 'dinero_real', 'pase', 'ruleta', 'cofre', 'regalo', 'tutorial', 'maestria', 'evento', 'soporte')),
  obtenido_en timestamptz not null default now(),
  primary key (usuario_id, item_id)
);

create table if not exists public.usuarios_equipamiento (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  personaje_id text not null references public.personajes(id),
  estilo_pelota_id text references public.estilos_pelota(id),
  habilidad_1 text,
  habilidad_2 text,
  ulti_id text references public.ultis(id),
  efecto_carga_id text references public.efectos_carga(id),
  especial_id text references public.especiales(id),
  defensivo_id text references public.defensivos(id),
  color_id text references public.colores_personaje(id),
  estilo_zona_id text references public.estilos_zona(id),
  marco_id text references public.marcos_perfil(id),
  marco_2v2_id text references public.marcos_perfil(id),
  mascota_id text references public.mascotas(id),
  reacciones_base_de text references public.personajes(id)
);

create table if not exists public.usuarios_reacciones (
  usuario_id ${U},
  personaje_id text not null,
  posicion integer not null check (posicion between 0 and ${POS_MAX}),
  reaccion_id text not null references public.items(id),
  primary key (usuario_id, personaje_id, posicion)
);

create table if not exists public.usuarios_personajes (
  usuario_id ${U},
  personaje_id text not null references public.personajes(id),
  puntos_maestria integer not null default 0 check (puntos_maestria >= 0),
${Object.values(ZONA_COLS).map((c) => `  ${c} integer not null default 0 check (${c} >= 0),`).join('\n')}
  primary key (usuario_id, personaje_id)
);

create table if not exists public.usuarios_maestria_premios (
  usuario_id ${U},
  personaje_id text not null references public.personajes(id),
  nivel integer not null references public.maestria_premios(nivel),
  cobrado_en timestamptz,
  duplicado_anuncio boolean not null default false,
  primary key (usuario_id, personaje_id, nivel)
);

create table if not exists public.usuarios_defensivo_evolucion (
  usuario_id ${U},
  defensivo_id text not null references public.defensivos(id),
  usos integer not null default 0 check (usos >= 0),
  nivel_cobrado integer not null default 0 check (nivel_cobrado >= 0),
  activa boolean not null default false check (not activa or nivel_cobrado >= 5),
  primary key (usuario_id, defensivo_id)
);
create table if not exists public.usuarios_zona (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  rayos integer not null default 0 check (rayos >= 0)
);

create table if not exists public.usuarios_tutorial (
  usuario_id ${U},
  aviso_id text not null,
  primary key (usuario_id, aviso_id)
);

create table if not exists public.usuarios_misiones (
  usuario_id ${U},
  mision_id text not null references public.misiones(id),
  cumplida_en timestamptz not null default now(),
  primary key (usuario_id, mision_id)
);

create table if not exists public.usuarios_eventos (
  usuario_id ${U},
  reto_id text not null references public.eventos_retos(id),
  avance integer not null default 0 check (avance >= 0),
  cobrado_en timestamptz,
  primary key (usuario_id, reto_id)
);

create table if not exists public.usuarios_pase (
  usuario_id ${U},
  temporada_id text not null references public.pase_temporadas(id),
  xp integer not null default 0 check (xp >= 0),
  premium boolean not null default false,
  bonus_cobrado boolean not null default false,
  primary key (usuario_id, temporada_id)
);

create table if not exists public.usuarios_pase_recompensas (
  usuario_id ${U},
  temporada_id text not null,
  nivel integer not null,
  linea text not null,
  item_id text references public.items(id),
  dinero_compensacion integer not null default 0 check (dinero_compensacion >= 0),
  cobrado_en timestamptz not null default now(),
  primary key (usuario_id, temporada_id, nivel, linea),
  foreign key (temporada_id, nivel, linea) references public.pase_recompensas(temporada_id, nivel, linea)
);

create table if not exists public.usuarios_ruleta (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  ciclo date,
  victorias integer not null default 0 check (victorias >= 0),
  -- (16-12-2026) AYUDA AL QUE GANA POCO (docs/ECONOMIA.md §8.1): lunes de la semana y dinero total ganado al empezarla
  semana date,
  semana_dinero integer check (semana_dinero >= 0)
);

create table if not exists public.usuarios_ruleta_giros (
  id uuid primary key default gen_random_uuid(),
  usuario_id ${U},
  ciclo date not null,
  indice integer not null check (indice >= 0),
  extra boolean not null default false,
  partida_id text,
  sector_id text references public.ruleta_premios(id),
  nivel_ruleta text not null default 'normal' check (nivel_ruleta in (${inList(Object.keys(W.tiers.bonusPct))})),
  toques integer not null default 0 check (toques >= 0),
  premio_tipo text check (premio_tipo in ('coins', 'coins2v2', 'xp', 'cash', 'item', 'chest')),
  premio_cantidad integer not null default 0 check (premio_cantidad >= 0),
  premio_item_id text references public.items(id),
  premio_base_cantidad integer check (premio_base_cantidad >= 0),
  premio_nombre text,
  cobrado boolean not null default false,
  duplicado_anuncio boolean not null default false,
  presentado boolean not null default false,
  semilla bigint check (semilla is null or semilla between 0 and 4294967295), -- (cambio 830) la sortea el servidor al girar
  creado_en timestamptz not null default now(),
  unique (usuario_id, extra, indice)
);
create index if not exists usuarios_ruleta_giros_usuario_idx on public.usuarios_ruleta_giros (usuario_id, ciclo);

create table if not exists public.usuarios_cofre (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  cofre_nivel integer not null references public.cofres(nivel),
  listo_en timestamptz not null
);

create table if not exists public.usuarios_login_diario (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  semana date,
  dias_cobrados integer[] not null default '{}',
  ultimo_cobro date,
  anuncio_dia date
);

create table if not exists public.usuarios_tienda_ofertas (
  usuario_id ${U},
  tipo text not null ${ITEM_TIPO_CHECK},
  ventana integer not null,
  posicion integer not null check (posicion >= 0),
  item_id text not null references public.items(id),
  precio_dinero integer check (precio_dinero >= 0),
  precio_clp integer check (precio_clp >= 0),
  descuento integer not null default 0 check (descuento between 0 and 100),
  producto_id text references public.productos_tienda(id),
  vence_en timestamptz not null,
  primary key (usuario_id, tipo, ventana, posicion)
);
create index if not exists usuarios_tienda_ofertas_vence_idx on public.usuarios_tienda_ofertas (vence_en);

create table if not exists public.usuarios_tienda_cambios (
  usuario_id ${U},
  semana date not null,
  tipo text not null references public.tienda_rotacion(tipo),
  primary key (usuario_id, semana, tipo)
);

create table if not exists public.usuarios_modo_riesgo (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  semana date not null,
  activado_en timestamptz not null
);

-- (10-12-2026, usuario, cambio 824) SOLO contadores por modo (una fila por cuenta y modo; no se guardan partidas). Los modos online
-- (1v1_online = amistoso o duelo, ranked, 2v2_online) los anota el SERVIDOR al terminar el partido; los de este teléfono contra bots
-- (1v1_bot, ranked_bot, 2v2, evento) llegan con el perfil y nunca bajan.
create table if not exists public.usuarios_estadisticas (
  usuario_id ${U},
  modo text not null check (modo in ('1v1_bot', '1v1_online', 'ranked', 'ranked_bot', '2v2', '2v2_online', 'evento')),
  jugadas integer not null default 0 check (jugadas >= 0),
  ganadas integer not null default 0 check (ganadas >= 0),
  perdidas integer not null default 0 check (perdidas >= 0),
  abandonos integer not null default 0 check (abandonos >= 0),
  games_ganados integer not null default 0 check (games_ganados >= 0),
  games_perdidos integer not null default 0 check (games_perdidos >= 0),
  ultima_partida timestamptz,
  primary key (usuario_id, modo)
);

-- (10-12-2026, usuario, cambio 835) PARTIDOS YA PAGADOS: el servidor entrega los premios de cada partido UNA vez (EXP, monedas, misiones,
-- maestría, rachas). Solo los últimos 30 de cada cuenta; pagada_en = hora del servidor (no paga dos partidos con muy poco tiempo entre ellos).
create table if not exists public.usuarios_partidas_pagadas (
  usuario_id ${U},
  partida_id text not null check (partida_id ~ '^[A-Za-z0-9:._-]{1,60}$'),
  pagada_en timestamptz not null,
  primary key (usuario_id, partida_id)
);

create table if not exists public.usuarios_rivales_recientes (
  usuario_id ${U},
  rival_id uuid not null references public.usuarios(id) on delete cascade,
  relacion text not null check (relacion in ('rival', 'companero')),
  jugado_en timestamptz not null default now(),
  primary key (usuario_id, rival_id),
  check (usuario_id <> rival_id)
);
create index if not exists usuarios_rivales_recientes_fecha_idx on public.usuarios_rivales_recientes (usuario_id, jugado_en desc);
create index if not exists usuarios_rivales_recientes_rival_idx on public.usuarios_rivales_recientes (rival_id);

-- ================================================================ 4. COMPETITIVO (1v1 Y 2V2)
create table if not exists public.usuarios_ranked (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  desbloqueado boolean not null default false,
  liga_id text not null default '${INITIAL}' references public.ligas(id),
  mejor_liga_id text not null default '${INITIAL}' references public.ligas(id),
  liga_vista_id text not null default '${INITIAL}' references public.ligas(id),
  semana date,
  mes date,
  temporada_cerrada date,
  semana_partidas integer not null default 0 check (semana_partidas >= 0),
  semana_neto integer not null default 0,
  semana_victorias integer not null default 0 check (semana_victorias >= 0),
  semana_derrotas integer not null default 0 check (semana_derrotas >= 0),
  semana_neto_en timestamptz,
  total_victorias integer not null default 0 check (total_victorias >= 0),
  total_derrotas integer not null default 0 check (total_derrotas >= 0),
  racha integer not null default 0 check (racha >= 0),
  mejor_racha integer not null default 0 check (mejor_racha >= 0),
  semana_racha integer not null default 0 check (semana_racha >= 0),
  semana_mejor_racha integer not null default 0 check (semana_mejor_racha >= 0)
);

create table if not exists public.usuarios_liga_2v2 (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  liga_id text not null default '${INITIAL}' references public.ligas(id),
  mejor_liga_id text not null default '${INITIAL}' references public.ligas(id),
  liga_vista_id text not null default '${INITIAL}' references public.ligas(id),
  semana date,
  semana_partidas integer not null default 0 check (semana_partidas >= 0),
  semana_neto integer not null default 0,
  semana_victorias integer not null default 0 check (semana_victorias >= 0),
  semana_derrotas integer not null default 0 check (semana_derrotas >= 0),
  semana_neto_en timestamptz,
  total_victorias integer not null default 0 check (total_victorias >= 0),
  total_derrotas integer not null default 0 check (total_derrotas >= 0),
  racha integer not null default 0 check (racha >= 0),
  mejor_racha integer not null default 0 check (mejor_racha >= 0),
  semana_racha integer not null default 0 check (semana_racha >= 0),
  semana_mejor_racha integer not null default 0 check (semana_mejor_racha >= 0)
);

create table if not exists public.ranking_semanal (
  id uuid primary key default gen_random_uuid(),
  usuario_id ${U},
  modo text not null check (modo in ('1v1', '2v2')),
  semana date not null,
  liga_id text not null references public.ligas(id),
  partidas integer not null default 0 check (partidas >= 0),
  victorias integer not null default 0 check (victorias >= 0),
  neto integer not null default 0,
  posicion integer check (posicion >= 1),
  sube_a text references public.ligas(id),
  elegible boolean not null default false,
  premio_monedas integer not null default 0 check (premio_monedas >= 0),
  premio_dinero integer not null default 0 check (premio_dinero >= 0),
  premio_rayos integer not null default 0 check (premio_rayos >= 0),
  premio_etiqueta text,
  cofre_dinero integer not null default 0 check (cofre_dinero >= 0),
  cobrado_en timestamptz,
  unique (usuario_id, modo, semana)
);

create table if not exists public.partidas_pendientes (
  usuario_id ${U},
  partida_id text not null,
  modo text not null check (modo in ('1v1', '2v2')),
  liga_id text references public.ligas(id),
  apuesta integer not null default 1 check (apuesta >= 1),
  entrada integer not null default 0 check (entrada >= 0),
  premio integer not null default 0 check (premio >= 0),
  riesgo integer not null default 1 check (riesgo >= 1),
  empezada_en timestamptz not null default now(),
  primary key (usuario_id, partida_id)
);

-- ================================================================ 5. ECONOMÍA (DINERO REAL Y ANUNCIOS)
create table if not exists public.transacciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios(id) on delete set null,
  tienda text not null check (tienda in ('google', 'apple')),
  tienda_transaccion_id text not null,
  producto_id text not null references public.productos_tienda(id),
  precio_pagado_micros bigint check (precio_pagado_micros >= 0),
  moneda text,
  estado text not null check (estado in ('validada', 'entregada', 'reembolsada', 'cancelada')),
  prueba boolean not null default false,
  comprobante text,
  creada_en timestamptz not null default now(),
  entregada_en timestamptz,
  reembolsada_en timestamptz,
  unique (tienda, tienda_transaccion_id)
);
create index if not exists transacciones_usuario_idx on public.transacciones (usuario_id);

create table if not exists public.anuncios_recompensas (
  id uuid primary key default gen_random_uuid(),
  usuario_id ${U},
  anuncio_id text not null unique,
  motivo text not null,
  referencia text,
  entregado_en timestamptz not null default now()
);
create index if not exists anuncios_recompensas_usuario_idx on public.anuncios_recompensas (usuario_id);
create index if not exists anuncios_recompensas_fecha_idx on public.anuncios_recompensas (entregado_en);

-- (10-12-2026, usuario, cambio 821) LO GANADO por origen: solo totales (sin historial). Nunca bajan (el servidor guarda el mayor).
create table if not exists public.usuarios_ganancias (
  usuario_id ${U},
  origen text not null check (origen in (${inList(earnings.EARN_ORIGINS)})),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  rayos integer not null default 0 check (rayos >= 0),
  items integer not null default 0 check (items >= 0),
  cobros integer not null default 0 check (cobros >= 0),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, origen)
);

-- ================================================================ 6. AMIGOS
create table if not exists public.amigos (
  usuario_id ${U},
  amigo_id uuid not null references public.usuarios(id) on delete cascade,
  desde timestamptz not null default now(),
  primary key (usuario_id, amigo_id),
  check (usuario_id <> amigo_id)
);
create index if not exists amigos_amigo_idx on public.amigos (amigo_id);

create table if not exists public.amigos_solicitudes (
  de_id uuid not null references public.usuarios(id) on delete cascade,
  para_id uuid not null references public.usuarios(id) on delete cascade,
  enviada_en timestamptz not null default now(),
  primary key (de_id, para_id),
  check (de_id <> para_id)
);
create index if not exists amigos_solicitudes_para_idx on public.amigos_solicitudes (para_id);

create table if not exists public.amigos_regalos (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references public.usuarios(id) on delete cascade,
  para_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('coins', 'coins2v2', 'xp', 'cash')),
  cantidad integer not null check (cantidad > 0),
  enviado_en timestamptz not null default now(),
  cobrado_en timestamptz,
  check (de_id <> para_id)
);
create index if not exists amigos_regalos_para_idx on public.amigos_regalos (para_id);
create index if not exists amigos_regalos_envio_idx on public.amigos_regalos (de_id, para_id, enviado_en desc);

-- ================================================================ 7. SOPORTE
create table if not exists public.reportes_errores (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios(id) on delete cascade,
  texto text not null,
  datos jsonb,
  creado_en timestamptz not null default now()
);
create index if not exists reportes_errores_fecha_idx on public.reportes_errores (creado_en);
create index if not exists reportes_errores_usuario_idx on public.reportes_errores (usuario_id);
`;

// lista de tablas (orden de creación) sacada del propio DDL: así ninguna queda sin seguridad
const TABLES = [...DDL.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
unique(TABLES.map((t) => ({ t })), (r) => r.t, 'tablas');

// descripción de cada tabla (se ve en el editor de tablas de Supabase)
const TABLE_COMMENTS = {
  usuarios: 'La cuenta de cada jugador (lo que es un solo valor). numero: su número de jugador (desde 111), nunca cambia. pais / pais_codigo / plataforma: dónde y desde qué (web, android, ios) se creó.',
  usuarios_identidades: 'Llaves de inicio de sesión de una cuenta: Google Play Juegos, Facebook, Google, Apple o invitado (id del teléfono).',
  sesiones: 'Sesiones abiertas (solo el hash del token). Se borran a los 30 días de vencer o cerrarse.',
  rarezas: 'Rarezas de los ítems (default, especial, épica, legendaria, apocalipsis).',
  personajes_pasivas: 'Las 5 pasivas (varios personajes comparten una). valor_min / valor_max: de nivel 1 a 10 de maestría.',
  personajes: 'Personajes. jugable = false: solo retrato (aún no se puede jugar, como el del final del Pase).',
  items: 'TODO lo que se tiene o se compra. precio_dinero = dinero virtual; precio_clp = dinero real (null = no se vende así). personaje_id: ítems de un personaje (reacciones, colores). admite_descuento: puede salir con la rebaja −30 % de la Tienda (nunca un legendario).',
  mascotas: 'Mascotas (se abren al llegar a la liga de configuracion.mascotas). Se compran (item_id; la de regalo sin ítem). Su DEFENSIVO está en defensivos.mascota_id.',
  especiales: 'Poderes del ESPECIAL (smash:<id>).',
  defensivos: 'Poderes del DEFENSIVO (defensive:<id>). mascota_id: lo hace esa mascota (solo se compra en MASCOTAS).',
  ultis: 'Poderes de la ULTI (inferno:<id>).',
  efectos_carga: 'Efectos de CARGANDO GOLPE (charge:<id>).',
  estilos_pelota: 'Efectos de pelota / estelas (style:<id>).',
  colores_personaje: 'Estilos de color de la ropa. Se tienen por personaje (ítem color:<id>:<personaje>) o para todos (item_id).',
  estilos_zona: 'Estilos de la ZONA (zone:<id>). La Eléctrica es de todos y no es un ítem.',
  ligas: 'Ligas (las mismas para 1v1 Ranked y la liga 2v2).',
  ligas_economia: 'Economía de cada liga por modo: entrada y premio por partido, meta semanal para subir (null = liga máxima) y recompensa semanal.',
  ligas_premios_posicion: 'Premios extra por posición al cerrar la semana (se suman a la recompensa de la liga).',
  marcos_perfil: 'Marcos del perfil: uno por liga y modo (se ganan al llegar a la liga).',
  niveles: 'Niveles de la cuenta: EXP para pasar al siguiente (null = nivel máximo) y regalo al llegar.',
  desbloqueos: 'Nivel de la cuenta con el que se abre cada cosa (ids de domain/unlocks.ts).',
  misiones: 'Misiones por partido (tipo partido) y del tutorial (tipo tutorial). monedas = premio en el 1v1.',
  misiones_tutorial_niveles: 'Misiones que trae el partido de cada nivel del tutorial (máximo 4). obligatoria: el nivel no sube sin cumplirlas.',
  eventos: 'EVENTOS del botón TORNEO (mapas con dificultades extra). inicio / fin null = siempre.',
  eventos_retos: 'Retos de los eventos (evento_id null = de todos). requiere: dificultad que debe estar encendida.',
  pase_temporadas: 'Temporadas del Pase (igual para todos). El Pase Premium se compra con su producto en productos_tienda.',
  pase_recompensas: 'Premio de cada nivel del Pase por línea (gratis / premium). Nivel 0 = regalo de bienvenida. mystery = SORPRESA: el servidor elige algo que el jugador no tenga.',
  ruleta_premios: 'Sectores de la ruleta diaria (peso en puntos básicos: suman 10000).',
  cofres: 'Cofre evolutivo: normal (0), especial (1) y épico (2), con su premio.',
  cofres_premios: 'Cosméticos que trae el cofre (el primero que el jugador no tenga).',
  login_diario_premios: 'Premio diario por día de la semana (1 = lunes … 7 = domingo).',
  maestria_premios: 'Premios por nivel de maestría de un personaje (puntos acumulados).',
  tienda_rotacion: 'Categorías de la Tienda que rotan: cada cuántas horas, cuántas se ven, oferta fija y precio del CAMBIO semanal.',
  regalos_amigos_opciones: 'Lo que puede traer un regalo entre amigos (peso relativo).',
  tienda_regalo_opciones: 'Lo que puede traer el REGALO GRATIS diario de la Tienda (peso relativo).',
  paquetes_dinero: 'Paquetes de DINERO virtual que se compran con dinero real (su producto está en productos_tienda).',
  productos_tienda: 'Productos de dinero real tal como se crean en Google Play Console y App Store Connect (MISMO id en las dos). precio_clp = referencia: cobra el precio de cada consola. variante: normal, rebaja (personaje con su pasiva repetida) u oferta (rebaja −30 % de la Tienda).',
  configuracion: 'Valores generales que el servidor usa y se cambian sin publicar la app.',
  usuarios_items: 'Lo que tiene cada jugador.',
  usuarios_equipamiento: 'Lo que lleva puesto cada jugador (null = el de por defecto).',
  usuarios_reacciones: 'Reacciones equipadas. personaje_id = * es la selección compartida por todos los personajes.',
  usuarios_personajes: 'Progreso por personaje: puntos de maestría y atributos de la ZONA.',
  usuarios_maestria_premios: 'Premios de maestría alcanzados (cobrado_en null = por cobrar).',
  defensivo_evolucion_niveles: 'EVOLUCIÓN DEL DEFENSIVO: los 5 niveles (usos, EXP y dinero al cobrar; el último da la evolución).',
  usuarios_defensivo_evolucion: 'Usos de cada defensivo, nivel de evolución cobrado y si la evolución está activada.',
  usuarios_zona: 'Rayos de la ZONA de la cuenta (se gastan en los atributos de cada personaje).',
  usuarios_tutorial: 'Avisos del tutorial ya vistos.',
  usuarios_misiones: 'Misiones del tutorial ya cumplidas (las del partido no se guardan: se cobran al terminar).',
  usuarios_eventos: 'Avance en los retos de los eventos.',
  usuarios_pase: 'Pase de cada jugador por temporada.',
  usuarios_pase_recompensas: 'Niveles del Pase ya cobrados, con lo que se entregó (el ítem de una SORPRESA no cambia).',
  usuarios_ruleta: 'Ruleta diaria: ciclo (día) y victorias del ciclo.',
  usuarios_ruleta_giros: 'Giros de la ruleta del ciclo (extra = giro de bonificación, no caduca).',
  usuarios_cofre: 'Cofre evolutivo del jugador (uno a la vez).',
  usuarios_login_diario: 'Premio diario: semana en curso (su lunes) y días ya cobrados (0 = lunes … 6 = domingo).',
  usuarios_tienda_ofertas: 'Ofertas que el servidor le mostró en la ventana actual (el precio no cambia hasta que vence la ventana).',
  usuarios_tienda_cambios: 'CAMBIO de ofertas pagado (una vez por categoría y semana).',
  usuarios_modo_riesgo: 'Última activación del MODO RIESGO x2.',
  usuarios_estadisticas: 'SOLO contadores de partidas por modo (no se guardan partidas).',
  usuarios_partidas_pagadas: 'Últimos 30 partidos ya pagados (el servidor entrega cada premio de partido una vez).',
  usuarios_rivales_recientes: 'Últimos 15 rivales o compañeros online (para agregarlos a amigos). Al entrar el 16.º se borra el más antiguo.',
  usuarios_ranked: 'Ranked 1v1: liga y semana en curso.',
  usuarios_liga_2v2: 'Liga 2v2: liga y semana en curso.',
  ranking_semanal: 'Cierre de cada semana (1v1 y 2v2) con su recompensa. Las cobradas de más de 8 semanas se borran.',
  partidas_pendientes: 'Partida con apuesta en curso (para liquidarla una sola vez). Se borra al liquidarla.',
  transacciones: 'Pagos con dinero real validados con Google / Apple. Nunca se borran.',
  usuarios_ganancias: 'Lo que ha ganado cada jugador por origen (pase, ruleta, cofre, premio diario, regalo de la Tienda, ligas, maestría, amigos): solo totales, nunca bajan.',
  anuncios_recompensas: 'Premios por anuncio ya entregados (un anuncio, una vez). Se borran a los 30 días.',
  amigos: 'Amistades: una fila por cada lado.',
  amigos_solicitudes: 'Solicitudes de amistad pendientes (se borran al responder o a los 30 días).',
  amigos_regalos: 'Regalos entre amigos (se borran al día de cobrarlos o a los 30 días).',
  reportes_errores: 'Reportes de errores de la app (se borran a los 30 días).',
};
for (const t of TABLES) if (!TABLE_COMMENTS[t]) fail(`tabla sin descripción: ${t}`);
for (const t of Object.keys(TABLE_COMMENTS)) if (!TABLES.includes(t)) fail(`descripción de una tabla que no existe: ${t}`);

// ================================================================ ACTUALIZACIÓN DE UNA BD YA CREADA
// (09-12-2026) Un "create table if not exists" no cambia una tabla que ya existe. Si la BD se creó con una versión anterior de este script,
// esta sección le agrega las columnas nuevas (con sus restricciones y valores) ANTES de cargar los datos, que solo agregan filas nuevas.
// En una BD nueva no hace nada. Columna nueva en una tabla que ya existía → agregarla también aquí (el verificador compara cada columna y
// restricción que se agrega con las del create table).
const idList = (ids, what) => (ids.length ? ids.map((id) => lit(id, what)).join(', ') : fail(`${what}: lista vacía`));
const conDescuento = ITEMS.filter((r) => r.admite_descuento).map((r) => r.id);
const deRebaja = PRODUCTOS.filter((p) => p.variante === 'rebaja').map((p) => p.id);
const tiendaCfg = CONFIG.find((r) => r.clave === 'tienda') ?? fail('falta la configuración tienda');
const UPGRADE = `
-- ================================================================ 8. ACTUALIZACIÓN DE UNA BD CREADA CON UNA VERSIÓN ANTERIOR DE ESTE SCRIPT
-- Los create table de arriba no cambian una tabla que ya existe: si la BD viene de una versión anterior, aquí se le agrega lo nuevo antes
-- de cargar los datos (las filas nuevas, como los productos de oferta, las agrega la sección 12). En una BD nueva no hace nada.
do $$
begin
  -- (09-12-2026) ofertas −30 % con dinero real: qué ítems pueden salir rebajados (los legendarios nunca)
  if not exists (select 1 from pg_attribute where attrelid = 'public.items'::regclass and attname = 'admite_descuento' and not attisdropped) then
    alter table public.items add column admite_descuento boolean not null default false;
    alter table public.items add check (not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis')));
    update public.items set admite_descuento = true where id in (${idList(conDescuento, 'ítems con rebaja')}) and rareza_id not in ('legendaria', 'apocalipsis');
  end if;
  -- (09-12-2026) productos de dinero real: normal, rebaja (personaje con su pasiva repetida) u oferta (rebaja −30 % de la Tienda)
  if not exists (select 1 from pg_attribute where attrelid = 'public.productos_tienda'::regclass and attname = 'variante' and not attisdropped) then
    alter table public.productos_tienda add column variante text not null default 'normal' check (variante in ('normal', 'rebaja', 'oferta'));
    update public.productos_tienda set variante = 'rebaja' where id in (${idList(deRebaja, 'productos de rebaja')});
    alter table public.productos_tienda add check (variante = 'normal' or entrega = 'item');
    alter table public.productos_tienda add unique (item_id, variante);
  end if;
  -- (09-12-2026) claves nuevas de la configuración de la Tienda (las que ya tiene no cambian)
  update public.configuracion
    set valor = ${json({ efectos_pelota_con_oferta: rot.STYLE_OFFERS, sufijo_producto_oferta: OFERTA }).raw} || valor, descripcion = ${lit(tiendaCfg.descripcion, 'configuracion.tienda')}
    where clave = 'tienda' and valor -> 'sufijo_producto_oferta' is null;
  -- (10-12-2026, usuario) de dónde se creó la cuenta: país (nombre y código) y plataforma (web, android, ios)
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'pais' and not attisdropped) then
    alter table public.usuarios add column pais text check (char_length(pais) <= 60);
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'pais_codigo' and not attisdropped) then
    alter table public.usuarios add column pais_codigo text check (pais_codigo ~ '^[A-Z]{2}$');
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'plataforma' and not attisdropped) then
    alter table public.usuarios add column plataforma text check (plataforma in (${inList(PLATAFORMAS)}));
  end if;
end;
$$;
`;

// ================================================================ FUNCIONES, DISPARADORES Y SEGURIDAD
const FUNCTIONS = `
-- ================================================================ 9. FUNCIONES Y DISPARADORES
-- actualizado_en al día en cada cambio (el servidor relee el catálogo si cambió)
create or replace function public.marcar_actualizado_en() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;
create or replace trigger items_actualizado_en before update on public.items
  for each row execute function public.marcar_actualizado_en();
create or replace trigger productos_tienda_actualizado_en before update on public.productos_tienda
  for each row execute function public.marcar_actualizado_en();
create or replace trigger configuracion_actualizado_en before update on public.configuracion
  for each row execute function public.marcar_actualizado_en();

-- últimos 15 rivales: al entrar uno nuevo se borran los más antiguos
create or replace function public.recortar_rivales_recientes() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.usuarios_rivales_recientes r
   where r.usuario_id = new.usuario_id
     and r.rival_id not in (
       select x.rival_id from public.usuarios_rivales_recientes x
        where x.usuario_id = new.usuario_id
        order by x.jugado_en desc, x.rival_id
        limit 15);
  return null;
end;
$$;
create or replace trigger usuarios_rivales_recientes_recortar after insert on public.usuarios_rivales_recientes
  for each row execute function public.recortar_rivales_recientes();

-- borrado automático (no saturar la BD): el servidor la llama una vez al día y recibe cuántas filas borró de cada tabla
create or replace function public.limpiar_datos_viejos() returns jsonb
language plpgsql set search_path = '' as $$
declare
  r jsonb := '{}'::jsonb;
  n integer;
begin
  delete from public.reportes_errores where creado_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('reportes_errores', n);
  delete from public.anuncios_recompensas where entregado_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('anuncios_recompensas', n);
  delete from public.sesiones where vence_en < now() - interval '30 days' or revocada_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('sesiones', n);
  delete from public.usuarios_tienda_ofertas where vence_en < now();
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_tienda_ofertas', n);
  delete from public.usuarios_tienda_cambios where semana < current_date - 14;
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_tienda_cambios', n);
  delete from public.usuarios_ruleta_giros
   where (not extra and ciclo < current_date - 2) or (extra and cobrado and creado_en < now() - interval '7 days');
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_ruleta_giros', n);
  delete from public.amigos_solicitudes where enviada_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('amigos_solicitudes', n);
  delete from public.amigos_regalos
   where enviado_en < now() - interval '30 days' or (cobrado_en is not null and enviado_en < now() - interval '1 day');
  get diagnostics n = row_count; r := r || jsonb_build_object('amigos_regalos', n);
  delete from public.ranking_semanal where cobrado_en is not null and semana < current_date - 56;
  get diagnostics n = row_count; r := r || jsonb_build_object('ranking_semanal', n);
  return r;
end;
$$;
`;

const SECURITY = `
-- ================================================================ 10. SEGURIDAD
-- RLS activado en TODAS las tablas y SIN políticas: la app nunca habla con Supabase. Solo el servidor (clave de servicio,
-- en /etc/nxogames.env) lee y escribe. Se quitan además los permisos de los roles públicos de Supabase (anon y authenticated).
${TABLES.map((t) => `alter table public.${t} enable row level security;`).join(NL)}

do $$
declare
  t text;
  f text;
begin
  foreach t in array array[${TABLES.map((t) => `'${t}'`).join(', ')}] loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on table public.%I from anon', t);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on table public.%I from authenticated', t);
    end if;
    -- el servidor (clave de servicio = rol service_role) sí: explícito, por si el proyecto no lo da solo
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    end if;
  end loop;
  foreach f in array array['public.marcar_actualizado_en()', 'public.recortar_rivales_recientes()', 'public.limpiar_datos_viejos()'] loop
    execute format('revoke execute on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function %s from anon', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke execute on function %s from authenticated', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on sequence public.usuarios_numero_seq from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on sequence public.usuarios_numero_seq from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage, select on sequence public.usuarios_numero_seq to service_role;
  end if;
end;
$$;
`;

const COMMENTS = Object.entries(TABLE_COMMENTS)
  .map(([t, c]) => `comment on table public.${t} is ${lit(c, `comentario de ${t}`)};`)
  .join('\n');

// ================================================================ DATOS INICIALES
const SEEDS = [
  ['rarezas', RAREZAS],
  ['personajes_pasivas', PASIVAS],
  ['personajes', PERSONAJES],
  ['items', ITEMS],
  ['mascotas', MASCOTAS],
  ['especiales', ESPECIALES],
  ['defensivos', DEFENSIVOS],
  ['ultis', ULTIS],
  ['efectos_carga', EFECTOS_CARGA],
  ['estilos_pelota', ESTILOS_PELOTA],
  ['colores_personaje', COLORES],
  ['estilos_zona', ESTILOS_ZONA],
  ['ligas', LIGAS],
  ['ligas_economia', LIGAS_ECONOMIA],
  ['ligas_premios_posicion', LIGAS_PREMIOS_POSICION],
  ['marcos_perfil', MARCOS],
  ['niveles', NIVELES],
  ['desbloqueos', DESBLOQUEOS],
  ['misiones', MISIONES],
  ['misiones_tutorial_niveles', MISIONES_NIVELES],
  ['eventos', EVENTOS],
  ['eventos_retos', RETOS],
  ['pase_temporadas', TEMPORADAS],
  ['pase_recompensas', RECOMPENSAS],
  ['ruleta_premios', RULETA],
  ['cofres', COFRES],
  ['cofres_premios', COFRES_PREMIOS],
  ['login_diario_premios', LOGIN],
  ['maestria_premios', MAESTRIA],
  ['defensivo_evolucion_niveles', DEFENSIVO_EVOLUCION],
  ['tienda_rotacion', ROTACION],
  ['regalos_amigos_opciones', REGALOS_AMIGOS],
  ['tienda_regalo_opciones', REGALO_TIENDA],
  ['paquetes_dinero', PAQUETES],
  ['productos_tienda', PRODUCTOS],
  ['configuracion', CONFIG],
];
for (const [t] of SEEDS) if (!TABLES.includes(t)) fail(`datos para una tabla que no existe: ${t}`);
// el orden de los datos debe seguir el de las tablas (las claves foráneas necesitan la fila antes)
const seedOrder = SEEDS.map(([t]) => TABLES.indexOf(t));
if (seedOrder.some((v, i) => i > 0 && v < seedOrder[i - 1])) fail('los datos no van en el orden de las tablas');

const seedSql = SEEDS.map(([t, rows]) => `-- ${t} (${rows.length})\n${insert(t, rows)}`).join('\n');
const summary = SEEDS.map(([t, rows]) => `--   ${t.padEnd(26)} ${String(rows.length).padStart(4)}`).join('\n');
const check = SEEDS.map(([t]) => `select '${t}' as tabla, count(*) as filas from public.${t}`).join('\nunion all ');

const sql = `-- =====================================================================================================================
-- NXO GAMES · BASE DE DATOS INICIAL (Supabase / PostgreSQL 15 o más)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs con los datos de frontend/src/domain/. No editar a mano: regenerar.
-- Diseño (tablas, columnas y reglas): docs/BASE-DE-DATOS.md.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run. Va en una sola transacción: si algo falla no se crea nada.
-- Se puede ejecutar más de una vez: crea solo lo que falta y NO pisa filas que ya existen (los precios cambiados en la BD se conservan).
-- Si la BD se creó con una versión anterior de este script, la sección 8 le agrega primero las columnas nuevas.
--
-- ${TABLES.length} tablas. Datos iniciales:
${summary}
-- =====================================================================================================================

begin;
${DDL}
${UPGRADE}
${FUNCTIONS}
${SECURITY}
-- ================================================================ 11. DESCRIPCIONES (se ven en el editor de tablas)
${COMMENTS}

-- ================================================================ 12. DATOS INICIALES (catálogo, precios, pase, ruleta, ligas, configuración…)
${seedSql}
commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: filas de cada tabla del catálogo
${check};
`;

// ================================================================ RestaurarBD.sql (10-12-2026, usuario)
// Vacía los datos de los JUGADORES y deja intacto el catálogo (todo lo que tiene datos iniciales: personajes, ítems, poderes, mascotas,
// precios, pase, ligas, configuración…). Tablas de jugadores = las que NO tienen datos iniciales; cada una debe ser `usuarios` o
// apuntar a `usuarios` (si no, el generador se detiene: hay que decidir a mano si es catálogo o de jugadores).
const seeded = new Set(SEEDS.map(([t]) => t));
const ddlOf = (t) => DDL.match(new RegExp(`create table if not exists public\\.${t} \\(\\n([\\s\\S]*?)\\n\\);`))?.[1] ?? '';
const PLAYER_TABLES = TABLES.filter((t) => !seeded.has(t));
for (const t of PLAYER_TABLES) {
  if (t !== 'usuarios' && !/references public\.usuarios\(id\)/.test(ddlOf(t))) fail(`RestaurarBD: ${t} no tiene datos iniciales ni apunta a usuarios: ¿catálogo o de jugadores?`);
}
for (const t of seeded) if (/references public\.usuarios\(id\)/.test(ddlOf(t))) fail(`RestaurarBD: la tabla del catálogo ${t} apunta a usuarios`);
const seqStart = DDL.match(/create sequence if not exists public\.usuarios_numero_seq start with (\d+);/)?.[1];
if (!seqStart) fail('RestaurarBD: no encuentro la secuencia usuarios_numero_seq');
const RESTORE_OUT = resolve(dirname(OUT), 'RestaurarBD.sql');
const restoreSql = `-- =====================================================================================================================
-- NXO GAMES · RESTAURAR BD (borra TODOS los jugadores; conserva el catálogo)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs junto con RacketsFuryBD.sql. No editar a mano: regenerar.
--
-- Para qué: en PRUEBAS, empezar de nuevo sin jugadores sin volver a crear la BD. Borra cuentas, llaves de inicio de sesión, sesiones,
-- progreso, compras, amigos, rankings y reportes. NO toca el catálogo (${seeded.size} tablas con sus datos: personajes, ítems y precios,
-- poderes, mascotas, ligas, pase, ruleta, premios, productos y configuración): un precio cambiado en la BD se conserva.
-- El número de jugador vuelve a empezar en ${seqStart}. NO SE PUEDE DESHACER.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run (el editor avisará "operación destructiva": es esto).
-- Los teléfonos con una sesión vieja crean otra cuenta al confirmar su personaje (o al abrir, si ya lo habían elegido).
--
-- ${PLAYER_TABLES.length} tablas de jugadores que se vacían:
${PLAYER_TABLES.map((t) => `--   ${t}`).join('\n')}
-- =====================================================================================================================

begin;
truncate table
${PLAYER_TABLES.map((t) => `  public.${t}`).join(',\n')}
restart identity;
alter sequence public.usuarios_numero_seq restart with ${seqStart};
commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: todas en 0
${PLAYER_TABLES.map((t) => `select '${t}' as tabla, count(*) as filas from public.${t}`).join('\nunion all ')};
`;

// ================================================================ EliminarBD.sql (10-12-2026, usuario)
// Borra TODO lo que crea RacketsFuryBD.sql (tablas con sus índices y disparadores, funciones y la secuencia) para volver a crearla desde
// cero con RacketsFuryBD.sql. No toca nada más del proyecto de Supabase (ni el esquema public ni lo de Supabase: auth, storage…).
const FUNCS = [...FUNCTIONS.matchAll(/create or replace function public\.(\w+)\(\)/g)].map((m) => m[1]);
if (!FUNCS.length) fail('EliminarBD: no encuentro las funciones');
const DROP_OUT = resolve(dirname(OUT), 'EliminarBD.sql');
const dropSql = `-- =====================================================================================================================
-- NXO GAMES · ELIMINAR BD (borra TODAS las tablas del juego, con sus datos)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs junto con RacketsFuryBD.sql. No editar a mano: regenerar.
--
-- Para qué: dejar el proyecto de Supabase vacío y volver a crear la BD desde cero con RacketsFuryBD.sql.
-- Borra las ${TABLES.length} tablas (jugadores Y catálogo: un precio cambiado en la BD se pierde), sus índices y disparadores, las
-- ${FUNCS.length} funciones y la secuencia del número de jugador. NO toca lo de Supabase (auth, storage…) ni el esquema public.
-- NO SE PUEDE DESHACER. Para borrar solo a los jugadores y conservar el catálogo: RestaurarBD.sql.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run (avisará "operación destructiva": es esto).
-- Después: pegar RacketsFuryBD.sql entero › Run.
-- =====================================================================================================================

begin;
${[...TABLES].reverse().map((t) => `drop table if exists public.${t} cascade;`).join('\n')}
${FUNCS.map((f) => `drop function if exists public.${f}() cascade;`).join('\n')}
drop sequence if exists public.usuarios_numero_seq;
commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: 0 tablas del juego
select count(*) as tablas_que_quedan from information_schema.tables
where table_schema = 'public' and table_name in (${TABLES.map((t) => `'${t}'`).join(', ')});
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, sql, 'utf8');
writeFileSync(RESTORE_OUT, restoreSql, 'utf8');
writeFileSync(DROP_OUT, dropSql, 'utf8');
console.log(`OK ${DROP_OUT}`);
console.log(`OK ${OUT}`);
console.log(`OK ${RESTORE_OUT} (${PLAYER_TABLES.length} tablas de jugadores; catálogo intacto)`);
console.log(`${TABLES.length} tablas · ${SEEDS.reduce((a, [, r]) => a + r.length, 0)} filas iniciales`);
console.log(`ítems agregados fuera de la Tienda: ${extras.join(', ')}`);
for (const w of warnings) console.log(`AVISO ${w}`);
