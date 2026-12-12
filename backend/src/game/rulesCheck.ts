/**
 * (cambio 830) ¿rules.gen.js está al día con frontend/src/domain/? Recalcula la huella de los archivos que entraron al paquete (los
 * lista su cabecera) igual que frontend/tools/build-server-rules.mjs. null = al día; si no, el motivo. Sin la carpeta frontend
 * (servidor desplegado sin ella) no se puede revisar: null.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export function rulesStale(gen = join(here, '..', '..', 'src', 'game', 'rules.gen.js'), front = join(here, '..', '..', '..', 'frontend')): string | null {
  if (!existsSync(gen) || !existsSync(front)) return null;
  const head = readFileSync(gen, 'utf8').slice(0, 20_000).split(/\r?\n/); // (cambio 933) en Windows git lo deja con CRLF: el '\r' rompía '(.*)$'
  const hash = /^\/\/ huella: ([0-9a-f]+)/.exec(head[1] ?? '')?.[1];
  const files = /^\/\/ archivos: (.*)$/.exec(head[2] ?? '')?.[1].split(' ').filter(Boolean);
  if (!hash || !files?.length) return 'rules.gen.js sin huella';
  const h = createHash('sha256');
  for (const f of files) {
    const p = join(front, f);
    if (!existsSync(p)) return `falta ${f}`;
    h.update(f).update(readFileSync(p, 'utf8').replace(/\r\n/g, '\n')); // (cambio 933) igual que build-server-rules.mjs: sin importar CRLF / LF
  }
  return h.digest('hex').slice(0, 16) === hash ? null : 'frontend/src/domain cambió: correr "npx tsx tools/build-server-rules.mjs" en frontend/';
}
