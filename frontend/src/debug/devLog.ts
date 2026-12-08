/**
 * (09-12-2026, usuario) LOG a un .txt SOLO en localhost (vite dev): las líneas se juntan y se mandan a /__dev-log (plugin devLog de
 * vite.config.ts), que las agrega a _temp/logs/<archivo>.txt. En el build (APK / web) `import.meta.env.DEV` es false y no hace nada.
 */
const LOCAL = import.meta.env.DEV && typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const queues = new Map<string, string[]>();
let timer = 0;

export function devLogOn() {
  return LOCAL;
}

export function devLog(file: string, line: string) {
  if (!LOCAL) return;
  const q = queues.get(file) ?? [];
  q.push(line);
  queues.set(file, q);
  if (!timer) timer = window.setTimeout(flush, 500);
}

function flush() {
  timer = 0;
  for (const [file, q] of queues) {
    if (!q.length) continue;
    const body = q.join('\n') + '\n';
    q.length = 0;
    fetch(`/__dev-log?f=${encodeURIComponent(file)}`, { method: 'POST', body, keepalive: true }).catch(() => {});
  }
}
