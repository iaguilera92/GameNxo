// (10-12-2026, usuario) Genera src/auth/timezoneCountries.ts: zona horaria IANA → país (para usuarios.pais).
// Fuente: la base de zonas horarias oficial (tzdb, dominio público): zone.tab (zona → país) y los alias de tzdata.zi (líneas "L"),
// porque algunos navegadores reportan nombres viejos (America/Buenos_Aires, Chile/Continental, Asia/Calcutta…).
// Uso (desde backend/):  node scripts/gen-timezones.mjs [carpeta zoneinfo]
// Por defecto lee la que trae Git para Windows: C:\Program Files\Git\mingw64\share\zoneinfo (en Linux: /usr/share/zoneinfo).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2] ?? (process.platform === 'win32' ? 'C:\\Program Files\\Git\\mingw64\\share\\zoneinfo' : '/usr/share/zoneinfo');
const zoneTab = readFileSync(join(dir, 'zone.tab'), 'utf8');
const tzdata = readFileSync(join(dir, 'tzdata.zi'), 'utf8');
const version = tzdata.match(/^# version (\S+)/m)?.[1] ?? '?';

const zone = new Map(); // zona → país
for (const line of zoneTab.split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [cc, , tz] = line.split('\t');
  if (!/^[A-Z]{2}$/.test(cc) || !tz) throw new Error(`línea rara en zone.tab: ${line}`);
  zone.set(tz, cc);
}
// alias: "L <destino> <alias>"; un alias de un alias se resuelve en varias pasadas
const links = [...tzdata.matchAll(/^L (\S+) (\S+)$/gm)].map((m) => [m[2], m[1]]);
for (let pass = 0; pass < 5; pass++) {
  for (const [alias, target] of links) if (!zone.has(alias) && zone.has(target)) zone.set(alias, zone.get(target));
}
// agrupado por país (más corto)
const byCc = new Map();
for (const [tz, cc] of [...zone].sort((a, b) => a[0].localeCompare(b[0]))) byCc.set(cc, [...(byCc.get(cc) ?? []), tz]);
const body = [...byCc].sort((a, b) => a[0].localeCompare(b[0])).map(([cc, list]) => `  ${cc}: ${JSON.stringify(list.join(' '))},`).join('\n');

for (const [tz, cc] of [['America/Santiago', 'CL'], ['America/Argentina/Buenos_Aires', 'AR'], ['America/Buenos_Aires', 'AR'], ['Chile/Continental', 'CL'], ['Europe/Madrid', 'ES']]) {
  if (zone.get(tz) !== cc) throw new Error(`comprobación: ${tz} debería ser ${cc} y es ${zone.get(tz)}`);
}

const out = `/**
 * GENERADO por backend/scripts/gen-timezones.mjs (no editar a mano). Zona horaria IANA → país (código ISO), para usuarios.pais.
 * Fuente: tzdb ${version} (dominio público): zone.tab y los alias de tzdata.zi. ${zone.size} zonas.
 */
const BY_COUNTRY: Record<string, string> = {
${body}
};

const MAP = new Map<string, string>();
for (const [cc, list] of Object.entries(BY_COUNTRY)) for (const tz of list.split(' ')) MAP.set(tz, cc);

/** país (código ISO de 2 letras) de una zona horaria IANA ("America/Santiago" → "CL"); null si no es de un país */
export const countryOfTimezone = (tz: string): string | null => MAP.get(tz) ?? null;
`;
const OUT = resolve(HERE, '../src/auth/timezoneCountries.ts');
writeFileSync(OUT, out, 'utf8');
console.log(`OK ${OUT}: ${zone.size} zonas, ${byCc.size} países (tzdb ${version})`);
