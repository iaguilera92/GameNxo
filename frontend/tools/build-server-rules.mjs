// (10-12-2026, usuario, cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS con las MISMAS reglas del juego: empaqueta
// src/domain/serverBundle.ts (operaciones de domain/serverOps.ts + perfil) en backend/src/game/rules.gen.js.
// Correr desde frontend/ después de cambiar algo de src/domain/:   npx tsx tools/build-server-rules.mjs
// El servidor revisa al arrancar (y en npm test) que el paquete esté al día con src/domain/ (huella de los archivos).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const front = join(here, '..');
const out = join(front, '..', 'backend', 'src', 'game', 'rules.gen.js');

const r = await build({
  entryPoints: [join(front, 'src', 'domain', 'serverBundle.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  write: false,
  metafile: true,
  legalComments: 'none',
  external: ['phaser'],
});
// huella: el contenido de cada archivo que entró al paquete (si cambia uno, hay que volver a generarlo)
const inputs = Object.keys(r.metafile.inputs).map((f) => relative(front, join(process.cwd(), f)).replace(/\\/g, '/')).sort();
const h = createHash('sha256');
// (cambio 933) sin importar los finales de línea (Windows CRLF / servidor LF): si no, la huella no coincide entre máquinas
for (const f of inputs) h.update(f).update(readFileSync(join(front, f), 'utf8').replace(/\r\n/g, '\n'));
const hash = h.digest('hex').slice(0, 16);
const code = r.outputFiles[0].text;
if (/from ["']phaser["']/.test(code)) throw new Error('el paquete del servidor no puede usar Phaser');
const head = `// GENERADO por frontend/tools/build-server-rules.mjs (cambio 830): NO editar. Reglas del juego para el servidor.\n// huella: ${hash}\n// archivos: ${inputs.join(' ')}\n`;
writeFileSync(out, head + code);
console.log(`OK ${out} (${inputs.length} archivos, ${(code.length / 1024).toFixed(0)} KB, huella ${hash})`);
