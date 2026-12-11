import { defineConfig, searchForWorkspaceRoot, type Plugin } from 'vite';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * public/personajes contiene las hojas FUENTE de los sprites (las que procesan tools/build-moves.mjs y build-ulti.mjs) y copias
 * de seguridad: ~50 MB que el juego no usa y que acabarían dentro del APK. Los respaldos nuevos van a _temp/respaldo_oficial/ (raíz del repo, fuera de public/). El juego solo lee de
 * personajes/ el retrato WebP de Nxo y las franjas de mirada para INFERNO y Duelo Red. El resto se quita de dist.
 * (Los emojis de personajes/Nxo/emojis/ son fuentes de tools/build-emote-thumbs.mjs: el juego usa assets/emotes/.)
 */
const GAZE_CHARACTERS = ['Nxo', 'Mai', 'Mat', 'Isa', 'Jun', 'Net', 'Zac', 'Rin', 'Flo', 'Gus'];
const KEEP_IN_PERSONAJES = ['Nxo/pj-nxo.webp', ...GAZE_CHARACTERS.map((name) => `${name}/pj-${name.toLowerCase()}-mirada.webp`)];
function trimSourceArt(): Plugin {
  let outDir = 'dist';
  return {
    name: 'trim-source-art',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const root = join(outDir, 'personajes');
      if (!existsSync(root)) return;
      const keep = join(outDir, '.keep-personajes');
      mkdirSync(keep, { recursive: true });
      for (const rel of KEEP_IN_PERSONAJES) {
        const from = join(root, rel);
        if (existsSync(from)) cpSync(from, join(keep, rel), { recursive: true });
      }
      rmSync(root, { recursive: true, force: true });
      cpSync(keep, root, { recursive: true });
      rmSync(keep, { recursive: true, force: true });
      const dirs = readdirSync(root);
      console.log('trim-source-art: personajes/ reducido a', dirs.map((d) => `${d}/{${readdirSync(join(root, d)).join(', ')}}`).join(' '));
    },
  };
}

/**
 * (09-12-2026, usuario) SOLO localhost (vite dev): POST /__dev-log?f=<nombre> agrega el texto a _temp/logs/<nombre>.txt (raíz del repo).
 * Lo usa src/debug/devLog.ts (p. ej. el log del DEFENSIVO del bot). No existe en el build ni en el APK.
 */
function devLog(): Plugin {
  const dir = fileURLToPath(new URL('../_temp/logs/', import.meta.url));
  return {
    name: 'dev-log',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev-log', (req, res) => {
        const name = (new URL(req.url ?? '', 'http://x').searchParams.get('f') ?? 'dev').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'dev';
        let body = '';
        req.on('data', (c) => { if (body.length < 200_000) body += c; });
        req.on('end', () => {
          mkdirSync(dir, { recursive: true });
          appendFileSync(join(dir, `${name}.txt`), body);
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}
export default defineConfig({
  base: './',
  plugins: [trimSourceArt(), devLog()],
  server: {
    // (cambio 881) Google Identity Services: la ventana de Google puede avisar a la página (postMessage) sin que la política COOP lo corte
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' },
    fs: {
      allow: [
        searchForWorkspaceRoot(fileURLToPath(new URL('.', import.meta.url))),
        fileURLToPath(new URL('../backend/src/friends/playerName.ts', import.meta.url)),
      ],
    },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2000,
  },
});
