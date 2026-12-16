/**
 * REVISIÓN del script de la BD (09-12-2026, usuario), independiente del generador: relee backend/db/RacketsFuryBD.sql como texto, lo valida
 * (comillas y paréntesis, columnas, NOT NULL, CHECK, claves únicas y foráneas, orden de creación, RLS y permisos de cada tabla) y compara
 * sus datos con el código del juego por otro camino (precios con priceFor / clpFor, Pase, ruleta, cofres, ligas, misiones…).
 *
 * Uso (desde frontend/), después de tools/gen-supabase-sql.mjs:  npx tsx tools/check-supabase-sql.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// (opcional) otra ruta del .sql como argumento, para revisar una copia: npx tsx tools/check-supabase-sql.mjs <ruta.sql>
const sql = readFileSync(process.argv[2] ? resolve(process.argv[2]) : resolve(ROOT, 'backend/db/RacketsFuryBD.sql'), 'utf8');
const dom = (m) => import(pathToFileURL(resolve(ROOT, `frontend/src/domain/${m}.ts`)).href);

const errors = [];
const err = (m) => errors.push(m);
let checks = 0;
const ok = (cond, m) => {
  checks++;
  if (!cond) err(m);
};

// ---------------------------------------------------------------- 1. sintaxis básica: comillas, paréntesis y $$ fuera de cadenas
function scan(text) {
  let depth = 0;
  let inStr = false;
  let inDollar = false;
  let inComment = false;
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') {
      line++;
      inComment = false;
      continue;
    }
    if (inComment) continue;
    if (inDollar) {
      if (c === '$' && text[i + 1] === '$') {
        inDollar = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (c === "'") {
        if (text[i + 1] === "'") i++;
        else inStr = false;
      }
      continue;
    }
    if (c === '-' && text[i + 1] === '-') {
      inComment = true;
      continue;
    }
    if (c === "'") inStr = true;
    else if (c === '$' && text[i + 1] === '$') {
      inDollar = true;
      i++;
    } else if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth < 0) err(`paréntesis de cierre de más en la línea ${line}`);
    } else if (c === ';' && depth !== 0) err(`';' dentro de paréntesis en la línea ${line}`);
  }
  ok(!inStr, 'cadena sin cerrar al final');
  ok(!inDollar, 'bloque $$ sin cerrar al final');
  ok(depth === 0, `paréntesis sin cerrar al final (${depth})`);
}
scan(sql);
ok(/^begin;$/m.test(sql) && /^commit;$/m.test(sql), 'falta begin; o commit;');
ok(sql.indexOf('\nbegin;') < sql.indexOf('create sequence') && sql.lastIndexOf('\ncommit;') > sql.lastIndexOf('on conflict do nothing;'), 'begin / commit fuera de lugar');
ok(!/\bdrop\s+(table|schema|function)\b/i.test(sql), 'el script no debe borrar tablas');
ok(!/\btruncate\b/i.test(sql), 'el script no debe vaciar tablas');

// ---------------------------------------------------------------- 2. DDL: tablas, columnas y restricciones
const tables = new Map(); // nombre -> { cols: Map(nombre -> {type, notNull, inList, min, refs}), pk: [], uniques: [[]], checks: [], fks: [] }
const order = [];
for (const m of sql.matchAll(/create table if not exists public\.(\w+) \(\n([\s\S]*?)\n\);/g)) {
  const [, name, body] = m;
  const t = { cols: new Map(), pk: [], uniques: [], checks: [], fks: [] };
  // separar por comas de primer nivel
  const parts = [];
  let depth = 0;
  let cur = '';
  let inStr = false;
  // (cambio 835) sin los comentarios -- de las columnas
  for (const c of body.replace(/--[^\n]*/g, '')) {
    if (c === "'") inStr = !inStr;
    if (!inStr && c === '(') depth++;
    if (!inStr && c === ')') depth--;
    if (!inStr && c === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  parts.push(cur.trim());
  for (const p of parts) {
    let mm;
    if ((mm = p.match(/^primary key \(([^)]+)\)$/))) t.pk = mm[1].split(',').map((s) => s.trim());
    else if ((mm = p.match(/^unique \(([^)]+)\)$/))) t.uniques.push(mm[1].split(',').map((s) => s.trim()));
    else if ((mm = p.match(/^foreign key \(([^)]+)\) references public\.(\w+)\(([^)]+)\)$/))) t.fks.push({ cols: mm[1].split(',').map((s) => s.trim()), table: mm[2], refCols: mm[3].split(',').map((s) => s.trim()) });
    else if (p.startsWith('check ')) t.checks.push(p.slice(6));
    else {
      const [col, ...rest] = p.split(/\s+/);
      const def = rest.join(' ');
      const c = { def, type: rest[0], notNull: /not null|primary key/.test(def), inList: null, min: null, minExcl: false, between: null, ref: null };
      if ((mm = def.match(/check \(\w+ in \(([^)]*)\)\)/))) c.inList = mm[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
      if ((mm = def.match(/check \(\w+ (>=|>) (\d+)\)/))) {
        c.min = Number(mm[2]);
        c.minExcl = mm[1] === '>';
      }
      if ((mm = def.match(/check \(\w+ between (\d+) and (\d+)\)/))) c.between = [Number(mm[1]), Number(mm[2])];
      if ((mm = def.match(/references public\.(\w+)\((\w+)\)/))) c.ref = { table: mm[2] ? mm[1] : mm[1], col: mm[2] };
      if (/primary key/.test(def)) t.pk = [col];
      if (/\bunique\b/.test(def)) t.uniques.push([col]);
      if (c.ref) t.fks.push({ cols: [col], table: c.ref.table, refCols: [c.ref.col] });
      if (t.cols.has(col)) err(`${name}: columna repetida ${col}`);
      t.cols.set(col, c);
    }
  }
  ok(t.pk.length > 0, `${name}: sin clave primaria`);
  for (const k of t.pk) ok(t.cols.has(k), `${name}: la clave primaria usa ${k}, que no existe`);
  tables.set(name, t);
  order.push(name);
}
ok(tables.size === 72, `se esperaban 72 tablas y hay ${tables.size}`); // (15-12-2026) + defensivo_evolucion_niveles y usuarios_defensivo_evolucion; (cambio 821) + usuarios_ganancias; (cambio 835) + usuarios_partidas_pagadas
// (10-12-2026, cambio 814) la liga 1v1 y 2v2 se guardan enteras desde /api/perfil (backend/src/profile/profileStore.ts): sus columnas
for (const [t, cols] of [
  ['usuarios_ranked', ['desbloqueado', 'liga_id', 'mejor_liga_id', 'liga_vista_id', 'semana', 'mes', 'temporada_cerrada', 'semana_partidas', 'semana_neto', 'semana_victorias', 'semana_derrotas', 'semana_neto_en', 'total_victorias', 'total_derrotas', 'racha', 'mejor_racha', 'semana_racha', 'semana_mejor_racha']],
  ['usuarios_liga_2v2', ['liga_id', 'mejor_liga_id', 'liga_vista_id', 'semana', 'semana_partidas', 'semana_neto', 'semana_victorias', 'semana_derrotas', 'semana_neto_en', 'total_victorias', 'total_derrotas', 'racha', 'mejor_racha', 'semana_racha', 'semana_mejor_racha']],
  ['ranking_semanal', ['modo', 'semana', 'liga_id', 'partidas', 'victorias', 'neto', 'posicion', 'sube_a', 'elegible', 'premio_monedas', 'premio_dinero', 'premio_rayos', 'premio_etiqueta', 'cobrado_en']],
  ['partidas_pendientes', ['partida_id', 'modo', 'liga_id', 'apuesta', 'entrada', 'premio', 'riesgo', 'empezada_en']],
  // (cambio 821) el PASE y LO GANADO por origen
  ['usuarios_pase', ['temporada_id', 'xp', 'premium', 'bonus_cobrado']],
  ['usuarios_pase_recompensas', ['temporada_id', 'nivel', 'linea', 'cobrado_en']],
  // (cambio 822) ruleta, cofre, premio diario y premios de maestría
  ['usuarios_ruleta', ['ciclo', 'victorias', 'semana', 'semana_dinero']],
  ['usuarios_ruleta_giros', ['ciclo', 'indice', 'extra', 'partida_id', 'sector_id', 'nivel_ruleta', 'toques', 'premio_tipo', 'premio_cantidad', 'premio_item_id', 'premio_base_cantidad', 'premio_nombre', 'cobrado', 'duplicado_anuncio', 'presentado', 'semilla']],
  ['usuarios_cofre', ['cofre_nivel', 'listo_en']],
  ['usuarios_login_diario', ['semana', 'dias_cobrados', 'ultimo_cobro', 'anuncio_dia']],
  ['usuarios_maestria_premios', ['personaje_id', 'nivel', 'cobrado_en', 'duplicado_anuncio']],
  ['usuarios_defensivo_evolucion', ['defensivo_id', 'usos', 'nivel_cobrado', 'activa']],
  // (cambio 823) amigos, modo riesgo y CAMBIO de ofertas por cuenta (friendsDb.ts, riskMode.ts, profileStore.ts)
  ['amigos', ['usuario_id', 'amigo_id', 'desde']],
  ['amigos_solicitudes', ['de_id', 'para_id', 'enviada_en']],
  ['amigos_regalos', ['id', 'de_id', 'para_id', 'tipo', 'cantidad', 'enviado_en', 'cobrado_en']],
  ['usuarios_rivales_recientes', ['usuario_id', 'rival_id', 'relacion', 'jugado_en']],
  ['usuarios_modo_riesgo', ['usuario_id', 'semana', 'activado_en']],
  ['usuarios_tienda_cambios', ['usuario_id', 'semana', 'tipo']],
  ['usuarios', ['numero', 'nombre', 'nivel', 'ultimo_acceso', 'onboarding_listo']],
  // (cambio 824) estadísticas por modo
  ['usuarios_estadisticas', ['usuario_id', 'modo', 'jugadas', 'ganadas', 'perdidas', 'abandonos', 'games_ganados', 'games_perdidos', 'ultima_partida']],
  ['usuarios_partidas_pagadas', ['usuario_id', 'partida_id', 'pagada_en']],
  ['usuarios_ganancias', ['origen', 'monedas', 'monedas_2v2', 'dinero', 'rayos', 'items', 'cobros', 'actualizado_en']],
]) for (const c of cols) ok(!!tables.get(t)?.cols.has(c), `${t}: falta la columna ${c} (la usa /api/perfil)`);
// cada referencia apunta a una tabla ya creada (o a sí misma) y a su clave primaria o a una columna única
for (const [name, t] of tables) {
  for (const fk of t.fks) {
    const target = tables.get(fk.table);
    ok(!!target, `${name}: referencia a una tabla que no existe: ${fk.table}`);
    if (!target) continue;
    ok(order.indexOf(fk.table) <= order.indexOf(name), `${name}: referencia a ${fk.table}, que se crea después`);
    const isKey = JSON.stringify(target.pk) === JSON.stringify(fk.refCols) || target.uniques.some((u) => JSON.stringify(u) === JSON.stringify(fk.refCols));
    ok(isKey, `${name}: la referencia a ${fk.table}(${fk.refCols}) no es su clave primaria ni una columna única`);
    for (const c of fk.cols) ok(t.cols.has(c), `${name}: la referencia usa la columna ${c}, que no existe`);
  }
}
// índices: tabla y columnas existentes
for (const m of sql.matchAll(/create index if not exists (\w+) on public\.(\w+) \(([^)]+)\);/g)) {
  const t = tables.get(m[2]);
  ok(!!t, `índice ${m[1]} sobre una tabla que no existe`);
  if (t) for (const c of m[3].split(',').map((s) => s.trim().split(' ')[0])) ok(t.cols.has(c), `índice ${m[1]}: columna ${c} no existe`);
}
// seguridad: RLS por tabla, revocaciones y descripciones
const rls = new Set([...sql.matchAll(/^alter table public\.(\w+) enable row level security;$/gm)].map((m) => m[1]));
const revoke = sql.match(/foreach t in array array\[([^\]]+)\]/)?.[1].split(',').map((s) => s.trim().replace(/'/g, '')) ?? [];
const comments = new Set([...sql.matchAll(/^comment on table public\.(\w+) is /gm)].map((m) => m[1]));
for (const name of order) {
  ok(rls.has(name), `${name}: sin RLS`);
  ok(revoke.includes(name), `${name}: sin quitar permisos a anon / authenticated`);
  ok(comments.has(name), `${name}: sin descripción`);
}
ok(rls.size === order.length && revoke.length === order.length && comments.size === order.length, 'seguridad o descripciones de tablas que no existen');
ok(!/create policy/i.test(sql), 'no debe haber políticas (la app no lee la BD)');
for (const f of ['marcar_actualizado_en', 'recortar_rivales_recientes', 'limpiar_datos_viejos']) {
  ok(new RegExp(`create or replace function public\\.${f}\\(\\)[\\s\\S]*?set search_path = ''`).test(sql), `función ${f}: sin search_path fijo`);
  ok(sql.includes(`'public.${f}()'`), `función ${f}: sin quitar permisos`);
}
// cada tabla nombrada dentro de las funciones existe, con las columnas usadas en los delete de limpieza
const fnBody = sql.slice(sql.indexOf('create or replace function public.limpiar_datos_viejos'), sql.search(/^-- =+ \d+\. SEGURIDAD$/m));
ok(/delete from public\.\w+/.test(fnBody), 'limpieza: no se encontró la función entre FUNCIONES y SEGURIDAD');
for (const m of fnBody.matchAll(/delete from public\.(\w+)\s+where ([^;]+);/g)) {
  const t = tables.get(m[1]);
  ok(!!t, `limpieza: la tabla ${m[1]} no existe`);
  if (!t) continue;
  for (const w of m[2].match(/\b[a-z_]+\b/g)) {
    if (['and', 'or', 'not', 'is', 'null', 'now', 'interval', 'days', 'day', 'current_date'].includes(w)) continue;
    ok(t.cols.has(w), `limpieza de ${m[1]}: la columna ${w} no existe`);
  }
}
for (const m of sql.matchAll(/create or replace trigger (\w+) (?:before|after) (?:update|insert) on public\.(\w+)/g)) {
  ok(tables.has(m[2]), `disparador ${m[1]} sobre una tabla que no existe`);
  if (m[1].endsWith('actualizado_en')) ok(tables.get(m[2])?.cols.has('actualizado_en'), `disparador ${m[1]}: la tabla no tiene actualizado_en`);
}

// ---------------------------------------------------------------- 3. DATOS: releer cada insert
function parseTuple(s, where) {
  // s = contenido entre paréntesis de una fila
  const vals = [];
  let i = 0;
  const skip = () => {
    while (s[i] === ' ') i++;
  };
  while (i < s.length) {
    skip();
    let v;
    if (s.startsWith('timestamptz ', i)) {
      i += 12;
      const end = s.indexOf("'", i + 1);
      v = { ts: s.slice(i + 1, end) };
      i = end + 1;
    } else if (s[i] === "'") {
      let out = '';
      i++;
      for (;;) {
        if (s[i] === "'" && s[i + 1] === "'") {
          out += "'";
          i += 2;
        } else if (s[i] === "'") {
          i++;
          break;
        } else if (i >= s.length) throw new Error(`cadena sin cerrar en ${where}`);
        else out += s[i++];
      }
      if (s.startsWith('::jsonb', i)) {
        i += 7;
        v = { json: JSON.parse(out) };
      } else if (/^\{[\d,]*\}$/.test(out)) v = { arr: out === '{}' ? [] : out.slice(1, -1).split(',').map(Number) };
      else v = out;
    } else {
      const m = s.slice(i).match(/^(null|true|false|-?\d+(?:\.\d+)?)/);
      if (!m) throw new Error(`valor ilegible en ${where}: ${s.slice(i, i + 30)}`);
      i += m[1].length;
      v = m[1] === 'null' ? null : m[1] === 'true' ? true : m[1] === 'false' ? false : Number(m[1]);
    }
    vals.push(v);
    skip();
    if (s[i] === ',') i++;
    else if (i < s.length) throw new Error(`se esperaba una coma en ${where}: ${s.slice(i, i + 30)}`);
  }
  return vals;
}
const data = new Map();
const insertOrder = [];
for (const m of sql.matchAll(/insert into public\.(\w+) \(([^)]+)\) values\n([\s\S]*?)\non conflict do nothing;/g)) {
  const [, name, colsTxt, body] = m;
  const cols = colsTxt.split(',').map((s) => s.trim());
  const t = tables.get(name);
  ok(!!t, `datos para una tabla que no existe: ${name}`);
  if (!t) continue;
  insertOrder.push(name);
  for (const c of cols) ok(t.cols.has(c), `${name}: insert con la columna ${c}, que no existe`);
  for (const [c, def] of t.cols) if (def.notNull && !/default/.test(def.def) && !cols.includes(c)) err(`${name}: el insert no da ${c} (not null sin valor por defecto)`);
  const rows = body.split('\n').map((l, k) => {
    const line = l.trim().replace(/,$/, '');
    if (!line.startsWith('(') || !line.endsWith(')')) throw new Error(`${name}: fila mal formada ${k + 1}: ${line.slice(0, 60)}`);
    const vals = parseTuple(line.slice(1, -1), `${name} fila ${k + 1}`);
    if (vals.length !== cols.length) err(`${name} fila ${k + 1}: ${vals.length} valores para ${cols.length} columnas`);
    return Object.fromEntries(cols.map((c, j) => [c, vals[j]]));
  });
  data.set(name, rows);
}
ok(insertOrder.length === 36, `se esperaban 36 inserts y hay ${insertOrder.length}`);
for (let k = 1; k < insertOrder.length; k++) ok(order.indexOf(insertOrder[k - 1]) < order.indexOf(insertOrder[k]), `orden de datos: ${insertOrder[k - 1]} antes que ${insertOrder[k]}`);
// el resumen de la cabecera coincide con las filas
for (const [name, rows] of data) {
  const m = sql.match(new RegExp(`^--   ${name} +(\\d+)$`, 'm'));
  ok(m && Number(m[1]) === rows.length, `cabecera: filas de ${name}`);
}

// restricciones sobre los datos
const keyOf = (r, cols) => JSON.stringify(cols.map((c) => r[c]));
for (const [name, rows] of data) {
  const t = tables.get(name);
  for (const [k, r] of rows.entries()) {
    for (const [c, def] of t.cols) {
      const v = r[c];
      if (v === undefined) continue;
      ok(!(def.notNull && v === null), `${name} fila ${k + 1}: ${c} no puede ser null`);
      if (v === null) continue;
      if (def.inList) ok(def.inList.includes(String(v)), `${name} fila ${k + 1}: ${c} = ${v} no está en (${def.inList})`);
      if (def.min !== null) ok(def.minExcl ? v > def.min : v >= def.min, `${name} fila ${k + 1}: ${c} = ${v} fuera de rango`);
      if (def.between) ok(v >= def.between[0] && v <= def.between[1], `${name} fila ${k + 1}: ${c} = ${v} fuera de ${def.between}`);
      if (def.type === 'integer') ok(Number.isInteger(v) && Math.abs(v) < 2 ** 31, `${name} fila ${k + 1}: ${c} = ${v} no es entero`);
      if (def.type === 'boolean') ok(typeof v === 'boolean', `${name} fila ${k + 1}: ${c} no es booleano`);
      if (def.type === 'text') ok(typeof v === 'string', `${name} fila ${k + 1}: ${c} no es texto`);
      if (def.type === 'jsonb') ok(typeof v === 'object' && 'json' in v, `${name} fila ${k + 1}: ${c} no es jsonb`);
      if (def.type === 'integer[]') ok(typeof v === 'object' && 'arr' in v, `${name} fila ${k + 1}: ${c} no es arreglo`);
      if (def.type === 'timestamptz') ok(typeof v === 'object' && 'ts' in v && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [A-Za-z_]+\/[A-Za-z_]+$/.test(v.ts), `${name} fila ${k + 1}: ${c} fecha rara`);
      if (def.type === 'date') ok(/^\d{4}-\d{2}-\d{2}$/.test(v), `${name} fila ${k + 1}: ${c} no es fecha`);
      if (def.type.startsWith('numeric')) ok(typeof v === 'number' && v < 100, `${name} fila ${k + 1}: ${c} fuera de numeric(5,3)`);
    }
    // CHECK de tabla conocidos
    for (const ch of t.checks) {
      let mm;
      if ((mm = ch.match(/^\(\((\w+) = '([^']+)'\) = \((\w+) is not null\)\)$/))) ok((r[mm[1]] === mm[2]) === (r[mm[3]] !== null), `${name} fila ${k + 1}: falla check ${ch}`);
      else if ((mm = ch.match(/^\(\((\w+) = '([^']+)'\) = \((\w+) is not null and (\w+) is not null\)\)$/)))
        ok((r[mm[1]] === mm[2]) === (r[mm[3]] !== null && r[mm[4]] !== null), `${name} fila ${k + 1}: falla check ${ch}`);
      else if (ch === '(fin > inicio)') ok(r.fin.ts > r.inicio.ts, `${name} fila ${k + 1}: fin antes que inicio`);
      else if (ch === "(not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis')))") ok(!(r.admite_descuento && (r.rareza_id === 'legendaria' || r.rareza_id === 'apocalipsis')), `${name} fila ${k + 1}: legendario con rebaja`);
      else if (ch === "(variante = 'normal' or entrega = 'item')") ok(r.variante === 'normal' || r.entrega === 'item', `${name} fila ${k + 1}: variante sin ítem`);
      else if (ch === '(inicio is null or fin is null or fin > inicio)') ok(r.inicio === null || r.fin === null, `${name}: revisar fechas`);
      else if (ch.startsWith('(usuario_id') || ch.startsWith('(de_id')) continue;
      else err(`${name}: check sin comprobar: ${ch}`);
    }
    const idCheck = t.cols.get('id')?.def.match(/check \(id ~ '([^']+)'\)/);
    if (idCheck) ok(new RegExp(idCheck[1]).test(r.id), `${name}: id ${r.id} no cumple ${idCheck[1]}`);
  }
  // clave primaria y únicas
  for (const u of [t.pk, ...t.uniques]) {
    const seen = new Set();
    for (const r of rows) {
      if (u.some((c) => r[c] === undefined || r[c] === null)) continue;
      const key = keyOf(r, u);
      ok(!seen.has(key), `${name}: clave repetida (${u}) = ${key}`);
      seen.add(key);
    }
  }
}
// claves foráneas entre los datos
for (const [name, rows] of data) {
  for (const fk of tables.get(name).fks) {
    const target = data.get(fk.table);
    if (!target) {
      err(`${name}: referencia a ${fk.table}, que no tiene datos`);
      continue;
    }
    const keys = new Set(target.map((r) => keyOf(r, fk.refCols)));
    for (const r of rows) {
      if (fk.cols.some((c) => r[c] === null || r[c] === undefined)) continue;
      ok(keys.has(keyOf(r, fk.cols)), `${name}: ${fk.cols} = ${keyOf(r, fk.cols)} no existe en ${fk.table}`);
    }
  }
}

// ---------------------------------------------------------------- 4. DATOS contra el CÓDIGO (por otro camino que el generador)
const D = (t) => data.get(t);
const by = (t, k = 'id') => new Map(D(t).map((r) => [r[k], r]));
const shop = await dom('shopCatalog');
const items = by('items');
// cada ítem de la Tienda, con lo que la Tienda cobra hoy (priceFor) y su rareza
for (const it of shop.SHOP_ITEMS) {
  const r = items.get(it.id);
  ok(!!r, `falta el ítem ${it.id}`);
  if (!r) continue;
  ok(r.nombre === it.name, `${it.id}: nombre ${r.nombre} ≠ ${it.name}`);
  ok(r.precio_clp === it.clp, `${it.id}: precio_clp ${r.precio_clp} ≠ ${it.clp}`);
  const virtual = it.kind === 'skin' ? shop.CHARACTER_PRICE_NEW : it.price;
  ok(r.precio_dinero === virtual, `${it.id}: precio_dinero ${r.precio_dinero} ≠ ${virtual}`);
  ok(r.rareza_id === (shop.itemRarity(it.id) ?? null), `${it.id}: rareza ${r.rareza_id} ≠ ${shop.itemRarity(it.id)}`);
  ok(r.disponible === it.available, `${it.id}: disponible`);
  ok(r.solo_mascotas === !!it.petOnly, `${it.id}: solo_mascotas`);
  ok(r.tipo === it.kind, `${it.id}: tipo`);
}
// lo que la Tienda cobra hoy (priceFor / clpFor, nivel 20, sin nada comprado) = lo que guarda la BD
const passivesMod = await dom('characterPassives');
const prod = by('productos_tienda');
for (const it of shop.SHOP_ITEMS) {
  ok(items.get(it.id)?.precio_dinero === shop.priceFor(it, 20, []), `${it.id}: priceFor da ${shop.priceFor(it, 20, [])} y la BD ${items.get(it.id)?.precio_dinero}`);
  ok(prod.get(it.id.replace(/[:-]/g, '_'))?.precio_clp === shop.clpFor(it, []), `${it.id}: clpFor da ${shop.clpFor(it, [])}`);
  if (it.kind !== 'skin') continue;
  // con otro personaje de su misma pasiva: el precio rebajado y su producto _rebaja
  const pas = passivesMod.passiveOf(it.id.slice(5))?.id;
  const twin = shop.SHOP_ITEMS.find((o) => o.kind === 'skin' && o.id !== it.id && passivesMod.passiveOf(o.id.slice(5))?.id === pas)?.id
    ?? ['nxo', 'gus', 'mai'].map((c) => `skin:${c}`).find((o) => o !== it.id && passivesMod.passiveOf(o.slice(5))?.id === pas);
  ok(!!twin, `${it.id}: sin otro personaje con su pasiva para probar la rebaja`);
  const reb = prod.get(it.id.replace(':', '_') + '_rebaja');
  ok(reb?.precio_clp === shop.clpFor(it, [twin]) && reb?.item_id === it.id, `${it.id}: producto _rebaja ${reb?.precio_clp} ≠ ${shop.clpFor(it, [twin])}`);
  const cfgReb = D('configuracion').find((r) => r.clave === 'personaje_misma_pasiva').valor.json;
  ok(cfgReb.precio_dinero === shop.priceFor(it, 20, [twin]) && cfgReb.precio_clp === shop.clpFor(it, [twin]), `${it.id}: configuración de la rebaja`);
}
// (09-12-2026) REBAJA −30 %: la marca de cada ítem es la del código, nunca un legendario, y cada ítem con rebaja y precio en pesos tiene su
// producto <id>_oferta al precio que muestra la app; ningún otro tiene producto de oferta
const rot = await dom('shopRotation');
for (const it of shop.SHOP_ITEMS) {
  const r = items.get(it.id);
  ok(r?.admite_descuento === rot.discountable(it), `${it.id}: admite_descuento ${r?.admite_descuento} ≠ ${rot.discountable(it)}`);
  const of = prod.get(it.id.replace(/[:-]/g, '_') + '_oferta');
  if (rot.discountable(it) && it.clp) ok(of?.variante === 'oferta' && of?.item_id === it.id && of?.precio_clp === rot.offerClp(it.clp) && of?.activo === it.available, `${it.id}: producto _oferta`);
  else ok(!of, `${it.id}: producto _oferta de más`);
}
for (const r of D('items')) ok(!(r.admite_descuento && (r.rareza_id === 'legendaria' || r.rareza_id === 'apocalipsis')), `${r.id}: legendario con rebaja`);
ok(D('productos_tienda').filter((p) => p.variante === 'oferta').length === shop.SHOP_ITEMS.filter((it) => rot.discountable(it) && it.clp).length, 'productos de oferta: cantidad');
// lo que la Tienda de la app rebaja de verdad (60 ventanas de 12 h): la marca y el precio del producto coinciden con lo que muestra
let deals = 0;
for (let k = 0; k < 60; k++) {
  const now = Date.UTC(2026, 11, 1, 15) + k * 12 * 3600_000;
  for (const kind of ['inferno', 'zone', 'style']) {
    for (const o of rot.shopOffers(kind, now).filter((x) => x.discount)) {
      deals++;
      ok(items.get(o.id)?.admite_descuento === true, `oferta de la Tienda sin admite_descuento: ${o.id}`);
      ok(prod.get(o.id.replace(/[:-]/g, '_') + '_oferta')?.precio_clp === o.clp, `oferta ${o.id}: la app muestra ${o.clp} y el producto cobra otro precio`);
    }
  }
}
ok(deals > 100, `se esperaban ofertas rebajadas en la Tienda (${deals})`);
const cfgTienda = D('configuracion').find((r) => r.clave === 'tienda').valor.json;
ok(cfgTienda.descuento_oferta_pct === rot.OFFER_DISCOUNT && cfgTienda.efectos_pelota_con_oferta === rot.STYLE_OFFERS, 'configuración de la rebaja');

// (09-12-2026) sección 8, ACTUALIZACIÓN de una BD creada con una versión anterior del script: va entre las tablas y los datos, cada
// columna que agrega es igual a la del create table, agrega TODAS las restricciones del create table que usan esa columna y marca
// exactamente las filas de los datos (una BD actualizada queda igual que una nueva)
{
  const from = sql.search(/^-- =+ \d+\. ACTUALIZACIÓN DE UNA BD/m);
  const to = sql.search(/^-- =+ \d+\. FUNCIONES Y DISPARADORES$/m);
  const up = from >= 0 && to > from ? sql.slice(from, to) : '';
  ok(/^do \$\$$/m.test(up) && up.trimEnd().endsWith('$$;'), 'falta la sección de actualización o está fuera de lugar');
  ok(from > sql.lastIndexOf('create table if not exists') && from < sql.indexOf('insert into public.'), 'la actualización va después de crear las tablas y antes de los datos');
  const added = [];
  const ifRe = /^  if not exists \(select 1 from pg_attribute where attrelid = 'public\.(\w+)'::regclass and attname = '(\w+)' and not attisdropped\) then\n([\s\S]*?)\n  end if;$/gm;
  for (const [, tn, col, body] of up.matchAll(ifRe)) {
    const t = tables.get(tn);
    ok(!!t?.cols.has(col), `actualización: ${tn}.${col} no está en el create table`);
    if (!t?.cols.has(col)) continue;
    added.push(`${tn}.${col}`);
    const stmt = (what) => new RegExp(`^    alter table public\\.${tn} add ${what};$`, 'gm');
    const add = [...body.matchAll(stmt(`column ${col} (.+)`))];
    ok(add.length === 1 && add[0][1] === t.cols.get(col).def, `actualización: ${tn}.${col} se agrega distinta del create table`);
    const checksUp = [...body.matchAll(stmt('check (.+)'))].map((x) => x[1]);
    const uniquesUp = [...body.matchAll(stmt('unique \\(([^)]+)\\)'))].map((x) => x[1].split(',').map((s) => s.trim()).join(','));
    for (const c of checksUp) ok(t.checks.includes(c), `actualización: ${tn} agrega un check que no está en el create table: ${c}`);
    for (const u of uniquesUp) ok(t.uniques.some((x) => x.join(',') === u), `actualización: ${tn} agrega un unique que no está en el create table: ${u}`);
    for (const c of t.checks.filter((c) => new RegExp(`\\b${col}\\b`).test(c))) ok(checksUp.includes(c), `actualización: falta el check de ${tn} ${c}`);
    for (const u of t.uniques.filter((x) => x.includes(col))) ok(uniquesUp.includes(u.join(',')), `actualización: falta el unique de ${tn} (${u})`);
  }
  ok(added.join() === 'items.admite_descuento,productos_tienda.variante,usuarios.pais,usuarios.pais_codigo,usuarios.plataforma',`actualización: columnas agregadas ${added.join(', ')}`);
  const ids = (re) => (up.match(re)?.[1] ?? '').split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean).sort().join();
  const want = (rows) => rows.map((r) => r.id).sort().join();
  ok(ids(/^    update public\.items set admite_descuento = true where id in \(([^)]*)\) and rareza_id not in \('legendaria', 'apocalipsis'\);$/m) === want(D('items').filter((r) => r.admite_descuento)), 'actualización: ítems con rebaja distintos de los datos');
  ok(ids(/^    update public\.productos_tienda set variante = 'rebaja' where id in \(([^)]*)\);$/m) === want(D('productos_tienda').filter((p) => p.variante === 'rebaja')), 'actualización: productos de rebaja distintos de los datos');
  const cfgUp = up.match(/^    set valor = '([^']*)'::jsonb \|\| valor, descripcion = '((?:[^']|'')*)'\n    where clave = 'tienda' and valor -> 'sufijo_producto_oferta' is null;$/m);
  const nuevas = cfgUp ? Object.entries(JSON.parse(cfgUp[1])) : [];
  ok(nuevas.some(([k]) => k === 'sufijo_producto_oferta') && nuevas.every(([k, v]) => JSON.stringify(cfgTienda[k]) === JSON.stringify(v)), 'actualización: claves nuevas de la Tienda distintas de los datos');
  ok(cfgUp?.[2].replace(/''/g, "'") === D('configuracion').find((r) => r.clave === 'tienda').descripcion, 'actualización: descripción de la Tienda distinta de los datos');
}
// productos: uno por cada ítem con precio en pesos, mismo precio, activo = disponible
for (const r of D('items').filter((i) => i.precio_clp !== null)) {
  const p = prod.get(r.id.replace(/[:-]/g, '_'));
  ok(!!p && p.item_id === r.id && p.variante === 'normal' && p.precio_clp === r.precio_clp && p.activo === r.disponible, `${r.id}: producto de dinero real`);
}
for (const p of shop.CASH_PACKS) {
  const pr = prod.get(p.id.replace('-', '_'));
  ok(pr?.precio_clp === p.clp && pr?.paquete_id === p.id && pr?.tipo_tienda === 'consumible', `paquete ${p.id}: producto`);
  ok(by('paquetes_dinero').get(p.id)?.dinero === p.cash, `paquete ${p.id}: dinero`);
}
ok(prod.get('cambio_nombre')?.precio_clp === shop.RENAME_PRICE.clp, 'cambio de nombre: precio');
const bpCfg = await dom('battlePassConfig');
const S = bpCfg.BP_SEASON;
ok(prod.get(`pase_${S.id.toLowerCase()}`)?.precio_clp === Number(S.premiumRealPrice.replace(/\D/g, '')), 'pase: precio');
for (const p of D('productos_tienda')) {
  ok(p.nombre.length <= 30, `producto ${p.id}: nombre de más de 30 (App Store)`);
  ok((p.descripcion ?? '').length <= 45, `producto ${p.id}: descripción de más de 45 (App Store)`);
}
// poderes: un registro por poder del código, con su ítem
const powers = { especiales: ['smashPowers', 'SMASH_POWERS', 'smash'], ultis: ['infernoPowers', 'INFERNO_POWERS', 'inferno'], defensivos: ['defensivePowers', 'DEFENSIVE_POWERS', 'defensive'], efectos_carga: ['chargeFx', 'CHARGE_FX', 'charge'] };
for (const [table, [mod, list, kind]] of Object.entries(powers)) {
  const defs = (await dom(mod))[list];
  const rows = by(table);
  ok(rows.size === defs.length, `${table}: ${rows.size} filas para ${defs.length} poderes`);
  for (const d of defs) {
    ok(rows.get(d.id)?.item_id === `${kind}:${d.id}`, `${table}: falta ${d.id}`);
    ok(items.has(`${kind}:${d.id}`), `${table}: el ítem ${kind}:${d.id} no existe`);
    if (table === 'defensivos') ok((rows.get(d.id)?.mascota_id ?? null) === (d.pet ?? null), `defensivo ${d.id}: mascota`);
  }
}
const pets = await import(pathToFileURL(resolve(ROOT, 'frontend/src/mascotas/mascotaArt.ts')).href);
ok(D('mascotas').length === pets.MASCOTA_IDS.length && pets.MASCOTA_IDS.every((id) => by('mascotas').get(id)?.nombre === pets.MASCOTA_NAME[id]), 'mascotas');
// (16-12-2026) cada mascota se compra (su ítem mascota:<id>, con el precio de su rareza) salvo la de regalo
const petsDom = await dom('pets');
for (const id of pets.MASCOTA_IDS) {
  const row = by('mascotas').get(id);
  const it = shop.shopItem(`mascota:${id}`);
  if (id === petsDom.FREE_PET) ok(!row?.item_id && !it, `${id}: la mascota de regalo no se vende`);
  else ok(row?.item_id === `mascota:${id}` && it && items.get(`mascota:${id}`)?.precio_clp === shop.PET_PRICE[it.rarity]?.clp, `${id}: ítem y precio de la mascota`);
}
// reacciones y colores
const emotes = await dom('emotes');
for (const v of emotes.EMOTE_VARIANTS) ok(items.get(v.item)?.tipo === 'emote', `falta la reacción ${v.item}`);
ok(D('items').filter((i) => i.tipo === 'emote').length === new Set(emotes.EMOTE_VARIANTS.map((v) => v.item)).size, 'reacciones de más');
for (const r of D('items').filter((i) => i.tipo === 'emote' && i.precio_clp !== null)) ok(r.precio_clp === shop.LEGENDARY_EMOTE_CLP && r.solo_dinero_real && r.rareza_id === 'legendaria', `${r.id}: reacción legendaria`);
const colors = await dom('charColors');
ok(D('colores_personaje').length === colors.CHAR_COLOR_LIST.length, 'colores');
for (const c of colors.CHAR_COLOR_LIST) ok(by('colores_personaje').has(c.id), `falta el color ${c.id}`);
const zone = await dom('zoneSkins');
ok(D('estilos_zona').length === zone.ZONE_SKIN_IDS.length, 'estilos de zona');
// personajes y pasivas
const { CATALOG } = await import(pathToFileURL(resolve(ROOT, 'frontend/src/characters/catalog.ts')).href);
const passives = await dom('characterPassives');
for (const c of CATALOG) ok(by('personajes').get(c.id)?.pasiva_id === passives.passiveOf(c.id)?.id && items.get(`skin:${c.id}`)?.personaje_id === c.id, `personaje ${c.id}`);
ok(D('personajes_pasivas').length === new Set(Object.values(passives.PASSIVES).map((p) => p.id)).size, 'pasivas');
// pase: cada nivel y línea
const kindAmount = (r) => (['cash', 'coins', 'coins2v2', 'rays'].includes(r.kind) ? r.amount : 0);
const pr = new Map(D('pase_recompensas').map((r) => [`${r.nivel}/${r.linea}`, r]));
const tiers = [[0, S.welcome], ...S.tiers.map((t, i) => [i + 1, t])];
for (const [n, t] of tiers) {
  for (const [line, key] of [['gratis', 'free'], ['premium', 'prem']]) {
    const r = pr.get(`${n}/${line}`);
    const c = t[key];
    ok(!!r && r.tipo === c.kind && r.cantidad === kindAmount(c), `pase nivel ${n} ${line}: ${r?.tipo}/${r?.cantidad} ≠ ${c.kind}/${kindAmount(c)}`);
    if (c.kind === 'mystery') ok(r.sorpresa_categoria === c.cat && r.sorpresa_legendaria === !!c.legend && r.sorpresa_primero_item_id === (c.first?.item ?? null), `pase nivel ${n} ${line}: sorpresa`);
    if (c.kind === 'item') ok(r.item_id === c.item, `pase nivel ${n} ${line}: ítem`);
    if (c.kind === 'character') ok(r.personaje_id === c.skin, `pase nivel ${n} ${line}: personaje`);
  }
}
ok(pr.size === tiers.length * 2, 'pase: filas de más');
const temp = D('pase_temporadas')[0];
ok(temp.id === S.id && temp.xp_por_nivel === S.xpPerTier && temp.niveles === S.tiers.length && temp.duplicado_dinero === S.duplicateCash && temp.mes === `${S.month}-01`, 'temporada del pase');
// ruleta
const wheel = (await dom('wheelConfig')).WHEEL;
ok(D('ruleta_premios').length === wheel.slots.length, 'ruleta: sectores');
wheel.slots.forEach((s, i) => {
  const r = D('ruleta_premios')[i];
  ok(r.id === s.id && r.tipo === s.prize.kind && r.peso === s.weight && r.cantidad === (s.prize.amount ?? 0) && r.orden === i + 1, `ruleta sector ${s.id}`);
});
ok(D('ruleta_premios').reduce((a, r) => a + r.peso, 0) === 10000, 'ruleta: los pesos no suman 10000');
// cofre, premio diario, maestría
const C = (await dom('chest')).CHEST;
C.rewards.forEach((r, n) => ok(by('cofres', 'nivel').get(n)?.monedas === r.coins && by('cofres', 'nivel').get(n)?.dinero === r.cash && by('cofres', 'nivel').get(n)?.xp === r.xp, `cofre ${n}`));
ok(JSON.stringify(D('cofres_premios').map((r) => r.item_id)) === JSON.stringify(C.epicItems.map((i) => i.id)), 'cofre épico: premios');
const L = (await dom('dailyLogin')).LOGIN;
L.rewards.forEach((r, i) => {
  const row = by('login_diario_premios', 'dia').get(i + 1);
  ok(row?.monedas === (r.coins ?? 0) && row?.dinero === (r.cash ?? 0) && row?.monedas_2v2 === (r.coins2v2 ?? 0), `premio diario día ${i + 1}`);
  for (const k of Object.keys(r)) ok(['coins', 'cash', 'coins2v2'].includes(k), `premio diario día ${i + 1}: campo ${k} sin columna`);
});
for (let n = 1; n <= passives.MASTERY.maxLevel; n++) {
  const r = passives.masteryReward(n);
  const row = by('maestria_premios', 'nivel').get(n);
  ok(row?.monedas === r.coins && row?.monedas_2v2 === r.coins2v2 && row?.dinero === r.cash && row?.sorpresa === r.mystery && row?.puntos_necesarios === passives.MASTERY_THRESHOLDS[n - 1], `maestría nivel ${n}`);
  for (const k of Object.keys(r)) ok(['coins', 'coins2v2', 'cash', 'mystery'].includes(k), `maestría: campo ${k} sin columna`);
}
// (15-12-2026) evolución del defensivo
const evoMod = await dom('defensiveEvolution');
for (let n = 1; n <= evoMod.DEF_EVO.levels; n++) {
  const row = by('defensivo_evolucion_niveles', 'nivel').get(n);
  ok(row?.usos_nivel === evoMod.DEF_EVO.usesPerLevel[n - 1] && row?.usos_acumulados === evoMod.DEF_EVO_TOTALS[n - 1] && row?.xp === evoMod.DEF_EVO.xp[n - 1] && row?.dinero === (evoMod.DEF_EVO.cash[n] ?? 0) && row?.da_evolucion === (n === evoMod.DEF_EVO.levels), `evolución del defensivo nivel ${n}`);
}
// ligas
const ranked = (await dom('rankedConfig')).RANKED;
const l2 = (await dom('league2v2')).LEAGUE_2V2;
for (const r of D('ligas_economia')) {
  if (r.modo === '1v1') {
    const l = ranked.leagues[r.liga_id];
    ok(r.entrada === l.entry && r.premio_victoria === l.entry * ranked.prizeMult && r.meta_semanal === l.target && r.premio_semanal_monedas === l.weekly.coins && r.premio_semanal_dinero === l.weekly.cash && r.desciende_a === l.demoteTo, `liga 1v1 ${r.liga_id}`);
  } else {
    const l = l2.leagues[r.liga_id];
    ok(r.meta_semanal === l.target && r.premio_semanal_monedas === l.weekly.coins && r.premio_semanal_dinero === l.weekly.cash && r.premio_semanal_rayos === l2.rays, `liga 2v2 ${r.liga_id}`);
  }
}
ranked.positionPrizes.forEach((p) => ok(D('ligas_premios_posicion').some((r) => r.hasta_posicion === p.upTo && r.monedas === p.coins && r.dinero === p.cash), `premio por posición ${p.label}`));
// misiones del tutorial por nivel
const tm = await dom('tutorialMissions');
for (let n = 1; n <= 20; n++) {
  const list = tm.tutorialMissionsFor(n) ?? [];
  const rows = D('misiones_tutorial_niveles').filter((r) => r.nivel === n).sort((a, b) => a.orden - b.orden).map((r) => r.mision_id);
  ok(JSON.stringify(rows) === JSON.stringify(list), `misiones del nivel ${n}: ${rows} ≠ ${list}`);
}
const mm = await dom('matchMissions');
for (const r of D('misiones')) ok(mm.missionDef(r.id)?.coins === r.monedas && mm.missionDef(r.id)?.title === r.titulo, `misión ${r.id}`);
// niveles, desbloqueos, rotación, regalos
const cfg = await import(pathToFileURL(resolve(ROOT, 'frontend/src/config.ts')).href);
for (const r of D('niveles')) ok(r.xp_necesaria === (r.nivel < cfg.MAX_LEVEL ? cfg.xpToNext(r.nivel) : null), `nivel ${r.nivel}: EXP`);
const unlocks = await dom('unlocks');
for (const [id, lv] of Object.entries(unlocks.UNLOCK_LEVEL)) ok(by('desbloqueos').get(id)?.nivel === lv, `desbloqueo ${id}`);
for (const [k, r] of Object.entries(rot.ROTATION)) ok(by('tienda_rotacion', 'tipo').get(k)?.horas === r.hours, `rotación ${k}`);
ok(D('regalos_amigos_opciones').length === (await dom('friends')).FRIEND_GIFT_OPTIONS.length, 'regalos de amigos');
ok(D('tienda_regalo_opciones').length === (await dom('shopGift')).SHOP_GIFT.options.length, 'regalo de la Tienda');
// configuración: jsonb válido y claves en español en lo que no es copia de una estructura del juego
for (const r of D('configuracion')) ok(r.valor && 'json' in r.valor, `configuración ${r.clave}: jsonb`);

// (10-12-2026, usuario) RestaurarBD.sql: vacía SOLO las tablas de jugadores (todas las que no tienen datos iniciales) y nunca el catálogo
if (!process.argv[2]) {
  let rs = '';
  try {
    rs = readFileSync(resolve(ROOT, 'backend/db/RestaurarBD.sql'), 'utf8');
  } catch {
    err('falta backend/db/RestaurarBD.sql (regenerar con gen-supabase-sql.mjs)');
  }
  if (rs) {
    const body = rs.match(/^truncate table\n([\s\S]*?)\nrestart identity;$/m)?.[1] ?? '';
    const cut = body.split(',').map((s) => s.trim().replace(/^public\./, '')).filter(Boolean);
    const cutSet = new Set(cut);
    ok(cut.length > 0 && cut.length === cutSet.size, 'RestaurarBD: lista de tablas vacía o repetida');
    for (const t of insertOrder) ok(!cutSet.has(t), `RestaurarBD: vacía la tabla del catálogo ${t}`);
    for (const t of order) if (!data.has(t)) ok(cutSet.has(t), `RestaurarBD: no vacía la tabla de jugadores ${t}`);
    for (const t of cut) ok(tables.has(t), `RestaurarBD: tabla que no existe ${t}`);
    // ninguna tabla que se conserva apunta a una que se vacía (si no, truncate falla o deja referencias rotas)
    for (const [name, t] of tables) if (!cutSet.has(name)) for (const fk of t.fks) ok(!cutSet.has(fk.table), `RestaurarBD: ${name} (se conserva) apunta a ${fk.table} (se vacía)`);
    const start = sql.match(/create sequence if not exists public\.usuarios_numero_seq start with (\d+);/)?.[1];
    ok(rs.includes(`alter sequence public.usuarios_numero_seq restart with ${start};`), 'RestaurarBD: no reinicia el número de jugador');
    ok(/^begin;$/m.test(rs) && /^commit;$/m.test(rs), 'RestaurarBD: sin transacción');
    ok(!/\b(drop|delete from)\b/i.test(rs.replace(/^--.*$/gm, '')), 'RestaurarBD: no debe borrar tablas ni filas con delete');
  }
  // (10-12-2026, usuario) EliminarBD.sql: borra exactamente lo que crea el script (tablas, funciones, secuencia) y nada más
  let ds = '';
  try {
    ds = readFileSync(resolve(ROOT, 'backend/db/EliminarBD.sql'), 'utf8');
  } catch {
    err('falta backend/db/EliminarBD.sql (regenerar con gen-supabase-sql.mjs)');
  }
  if (ds) {
    const code = ds.replace(/^--.*$/gm, '');
    const dropped = [...code.matchAll(/^drop table if exists public\.(\w+) cascade;$/gm)].map((m) => m[1]);
    ok(JSON.stringify([...dropped].sort()) === JSON.stringify([...order].sort()), 'EliminarBD: no borra exactamente las tablas del script');
    const fnsCreated = [...sql.matchAll(/create or replace function public\.(\w+)\(\)/g)].map((m) => m[1]).sort();
    const fnsDropped = [...code.matchAll(/^drop function if exists public\.(\w+)\(\) cascade;$/gm)].map((m) => m[1]).sort();
    ok(fnsCreated.length > 0 && JSON.stringify(fnsCreated) === JSON.stringify(fnsDropped), 'EliminarBD: no borra exactamente las funciones del script');
    ok(/^drop sequence if exists public\.usuarios_numero_seq;$/m.test(code), 'EliminarBD: no borra la secuencia');
    const drops = code.match(/\bdrop\b/gi)?.length ?? 0;
    ok(drops === dropped.length + fnsDropped.length + 1, 'EliminarBD: borra algo que el script no crea');
    ok(!/\b(drop schema|truncate|delete from|auth\.|storage\.)/i.test(code), 'EliminarBD: no debe tocar el esquema ni lo de Supabase');
    ok(/^begin;$/m.test(code) && /^commit;$/m.test(code), 'EliminarBD: sin transacción');
  }
}

console.log(`${checks} comprobaciones · ${errors.length} errores`);
if (errors.length) process.exitCode = 1;
for (const e of errors) console.log('ERROR', e);
console.log('tablas:', order.length, '· inserts:', insertOrder.length, '· filas:', [...data.values()].reduce((a, r) => a + r.length, 0));
