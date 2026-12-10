/**
 * (09-12-2026, usuario) PRUEBA DE LA CONEXIÓN A SUPABASE:  npm run db:check   (desde backend/)
 * Usa SUPABASE_URL y SUPABASE_SECRET_KEY de backend/.env (o del entorno). Cuenta las filas de cada tabla del catálogo y las compara
 * con las del script backend/db/RacketsFuryBD.sql (su encabezado "Datos iniciales"). No escribe nada en la BD.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONFIG } from '../src/config/env.js';
import { createDb } from '../src/db/supabase.js';

const sqlFile = fileURLToPath(new URL('../db/RacketsFuryBD.sql', import.meta.url));
const header = readFileSync(sqlFile, 'utf8').split('Datos iniciales:')[1]?.split('-- =====')[0] ?? '';
const expected = [...header.matchAll(/^--\s+(\w+)\s+(\d+)\s*$/gm)].map((m) => [m[1], Number(m[2])] as const);
if (!expected.length) throw new Error('no se encontraron los conteos en el encabezado de RacketsFuryBD.sql');

const db = createDb(CONFIG);
if (!db) {
  console.error('Falta SUPABASE_URL / SUPABASE_SECRET_KEY: llénalas en backend/.env (copia de .env.example).');
  process.exit(1);
}
const ping = await db.ping();
if (!ping.configured || !ping.ok) {
  console.error(`SIN conexión: ${ping.configured && !ping.ok ? ping.error : ''}`);
  process.exit(1);
}
console.log(`Conectado a ${CONFIG.supabaseUrl} (${ping.ms} ms). Filas por tabla (BD / script):`);
let bad = 0;
for (const [table, want] of expected) {
  const got = await db.count(table);
  const okRow = got === want;
  if (!okRow) bad++;
  console.log(`  ${okRow ? 'ok' : 'DISTINTO'}  ${table.padEnd(26)} ${String(got).padStart(4)} / ${want}`);
}
console.log(bad ? `\n${bad} tablas distintas del script: ¿se corrió la última versión de RacketsFuryBD.sql?` : `\nTodo igual al script (${expected.length} tablas).`);
process.exit(bad ? 1 : 0);
