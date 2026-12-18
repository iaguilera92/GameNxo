/**
 * (cambio 959, usuario: "a un jugador se le quedó la pantalla en negro al dar JUGAR la primera vez: hay que avisar si se pega y dejar un log")
 * VIGILANTE de cuelgues, para todo el juego (no solo el partido online):
 *   - errores (los mismos de errorGuard: cuadro, window, promesas) -> se guardan en el teléfono y se mandan como reporte automático;
 *   - CONGELADO: con la app a la vista, si el bucle del juego no avanza en FROZEN_MS (Phaser se detuvo) -> reporte y aviso en pantalla;
 *   - PANTALLA NEGRA: si ninguna escena está activa y visible en BLACK_MS, o una escena lleva más de LOAD_MS cargando -> reporte y aviso.
 * El aviso es HTML (funciona aunque Phaser esté parado): "El juego se trabó" con REINTENTAR (recarga la app). Los reportes van por el mismo
 * camino de REPORTAR BUG (POST /api/bug-report, con cola si no hay red), con el texto marcado [auto]. Guardado local: 'gamenxo.crashlog'
 * (los últimos 30), para leerlo desde la consola o adjuntarlo.
 */
import type Phaser from 'phaser';
import { queueAutoReport } from '../ui/BugReportDialog';

const LOG_KEY = 'gamenxo.crashlog';
// (16-12-2026, usuario: salía "se trabó" mientras el partido aún cargaba y con SEGUIR ESPERANDO seguía bien) más margen:
// un teléfono lento puede tardar en subir texturas y cargar personajes. La carga solo cuenta si su progreso NO avanza.
const FROZEN_MS = 15000;
const BLACK_MS = 20000;
const LOAD_MS = 45000;
/** como mucho estos reportes automáticos por sesión de la app (sin inundar el servidor) */
const MAX_REPORTS = 6;

let reports = 0;
const sent = new Set<string>();

function saveLocal(line: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as unknown;
    const list = Array.isArray(raw) ? (raw as string[]) : [];
    list.push(`${new Date().toISOString()} ${line}`);
    localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(-30)));
  } catch {
    /* sin almacenamiento */
  }
}

let gameRef: Phaser.Game | null = null;
const scenesNow = () => {
  try {
    return (gameRef?.scene.getScenes(true) ?? []).map((s) => s.sys.settings.key).join(',') || 'ninguna';
  } catch {
    return '?';
  }
};

/**
 * (15-12-2026, usuario: "creo que es timeout, no alcanza a cargar la multimedia") DIAGNÓSTICO que viaja con cada reporte automático, para saber
 * exactamente por qué salió "EL JUEGO SE TRABÓ": escenas (activas, visibles, cargando), por cada carga en curso su avance, los archivos que
 * siguen en vuelo (con su URL y hace cuánto) y los que FALLARON, las texturas cargadas, la memoria, la red y lo último que quedó en el log local.
 */
const failedFiles: string[] = [];
const fileStart = new Map<string, number>();
const hooked = new WeakSet<object>();
function hookLoader(s: Phaser.Scene) {
  const load = s.load as Phaser.Loader.LoaderPlugin | undefined;
  if (!load || hooked.has(load)) return;
  hooked.add(load);
  const key = s.sys.settings.key;
  load.on('loaderror', (f: Phaser.Loader.File) => {
    failedFiles.push(`${new Date().toISOString().slice(11, 19)} ${key}:${f.key} ${String(f.url ?? f.src ?? '').slice(-80)} (${f.xhrLoader?.status ?? '?'})`);
    if (failedFiles.length > 12) failedFiles.shift();
  });
  load.on('fileprogress', (f: Phaser.Loader.File) => {
    if (!fileStart.has(f.src)) fileStart.set(f.src, performance.now());
  });
  load.on('load', (f: Phaser.Loader.File) => fileStart.delete(f.src));
}
function diagnose(): string {
  const out: string[] = [];
  const now = performance.now();
  try {
    const g = gameRef;
    if (g) {
      const all = g.scene.getScenes(false);
      out.push(`escenas: ${all.map((s) => `${s.sys.settings.key}[${s.sys.settings.status}${s.sys.isVisible() ? '' : ',oculta'}]`).join(' ')}`);
      for (const s of all) {
        // (18-12-2026, reportes: "(a.inflight ?? []) is not iterable") inflight y list son Phaser.Structs.Set (no Set de JS): se leen sus `entries`
        const ld = s.load as Phaser.Loader.LoaderPlugin & { inflight?: { size: number; entries: Phaser.Loader.File[] } | null; list?: { size: number } | null };
        if (!ld || (s.sys.settings.status !== 3 && !(ld.inflight?.size ?? 0))) continue;
        const infl = (ld.inflight?.entries ?? []).slice(0, 6).map((f) => `${f.key}=${String(f.url ?? f.src ?? '').slice(-60)} ${fileStart.has(f.src) ? Math.round((now - (fileStart.get(f.src) ?? now)) / 1000) + 's' : ''}`);
        out.push(`carga ${s.sys.settings.key}: ${ld.totalComplete}/${ld.totalToLoad} ok, ${ld.totalFailed} fallaron, en cola ${ld.list?.size ?? '?'}, en vuelo ${ld.inflight?.size ?? 0}${infl.length ? ': ' + infl.join(' | ') : ''}`);
      }
      out.push(`texturas: ${Object.keys(g.textures.list).length} · loop ${g.loop.running ? 'corriendo' : 'parado'} fps ${Math.round(g.loop.actualFps)}`);
    }
  } catch (e) {
    out.push(`(diagnóstico falló: ${(e as Error).message})`);
  }
  if (failedFiles.length) out.push(`archivos fallidos: ${failedFiles.slice(-6).join(' | ')}`);
  out.push(`memoria: ${memNow() || '?'}`);
  const c = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } }).connection;
  out.push(`red: ${navigator.onLine ? 'en línea' : 'SIN RED'}${c ? ` ${c.effectiveType ?? ''} ${c.downlink ?? '?'}Mbps rtt ${c.rtt ?? '?'}ms${c.saveData ? ' ahorro' : ''}` : ''}`);
  out.push(`app abierta hace ${Math.round(now / 1000)} s · visible ${typeof document !== 'undefined' ? document.visibilityState : '?'}`);
  try {
    const raw = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as string[];
    if (Array.isArray(raw) && raw.length) out.push(`log previo: ${raw.slice(-4).join(' || ').slice(0, 700)}`);
  } catch {
    /* sin almacenamiento */
  }
  return out.join('\n');
}/** guarda y (una vez por motivo) manda un reporte automático, con su DIAGNÓSTICO (diagnose) */
export function crashReport(kind: string, detail: string) {
  const line = `[auto ${kind}] ${detail} | escenas=${scenesNow()}`;
  saveLocal(line);
  const key = `${kind}|${detail.slice(0, 60)}`;
  if (sent.has(key) || reports >= MAX_REPORTS) return;
  sent.add(key);
  reports++;
  queueAutoReport(line, diagnose());
}

let overlay: HTMLDivElement | null = null;
function showStuck(why: string) {
  if (overlay || typeof document === 'undefined') return;
  overlay = document.createElement('div');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
    'background:rgba(2,6,15,0.92);color:#fff;font-family:"Lilita One","Arial Black",sans-serif;text-align:center;padding:24px';
  const title = document.createElement('div');
  title.textContent = 'EL JUEGO SE TRABÓ';
  title.style.cssText = 'font-size:34px;color:#ffd23f';
  const sub = document.createElement('div');
  sub.textContent = 'Ya enviamos un aviso para arreglarlo.';
  sub.style.cssText = 'font-size:20px;color:#cfe0ff';
  const btn = document.createElement('button');
  btn.textContent = 'REINTENTAR';
  btn.style.cssText = 'font-family:inherit;font-size:26px;padding:14px 38px;border:0;border-radius:16px;background:#3aa0ff;color:#fff';
  btn.onclick = () => location.reload();
  const close = document.createElement('button');
  close.textContent = 'SEGUIR ESPERANDO';
  close.style.cssText = 'font-family:inherit;font-size:16px;padding:8px 18px;border:0;border-radius:12px;background:#24324f;color:#cfe0ff';
  close.onclick = () => {
    overlay?.remove();
    overlay = null;
    stuckSince = 0;
  };
  overlay.append(title, sub, btn, close);
  overlay.dataset.why = why;
  document.body.appendChild(overlay);
}

let stuckSince = 0;

/**
 * (14-12-2026, log online: "a un jugador se le desconectó al cargar el partido") CIERRE DURANTE EL PARTIDO ONLINE.
 * Si el teléfono se queda sin memoria, Android mata el WebView y no alcanza a quedar ningún error: el servidor solo ve 'transport close'.
 * Por eso se anota ANTES (etapa: vs → carga → partido) y se borra al salir bien. Si al abrir la app la anotación sigue ahí, la app se
 * cerró en esa etapa: reporte automático con la etapa, los personajes, la memoria del teléfono y si la app pasó a segundo plano
 * (en ese caso pudo cerrarla el jugador).
 */
const MATCH_KEY = 'gamenxo.matchload';
/** una anotación más vieja no se reporta (la app quedó cerrada mucho tiempo: no se sabe qué pasó) */
const MATCH_MAX_AGE_MS = 30 * 60_000;
/** `alive` = último latido (cada ~2 s mientras la app corre): dice cuándo se cerró de verdad, no solo cuándo empezó la etapa */
type MatchMark = { stage: string; at: number; since: number; info: string; hidden?: boolean; mem?: string; alive?: number };

function memNow() {
  const parts: string[] = [];
  const dm = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (dm) parts.push(`teléfono ${dm} GB`);
  const pm = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  if (pm) parts.push(`JS ${Math.round(pm.usedJSHeapSize / 2 ** 20)}/${Math.round(pm.jsHeapSizeLimit / 2 ** 20)} MB`);
  return parts.join(', ');
}

function readMark(): MatchMark | null {
  try {
    const m = JSON.parse(localStorage.getItem(MATCH_KEY) ?? 'null') as MatchMark | null;
    return m && typeof m.stage === 'string' && typeof m.at === 'number' ? m : null;
  } catch {
    return null;
  }
}
function writeMark(m: MatchMark) {
  try {
    localStorage.setItem(MATCH_KEY, JSON.stringify(m));
  } catch {
    /* sin almacenamiento */
  }
}

/** Anota la etapa del partido online en curso (`info`: personajes, modo, sala; se conserva si no se pasa). */
export function markMatchStage(stage: 'vs' | 'carga' | 'partido', info?: string) {
  const prev = readMark();
  const now = Date.now();
  writeMark({ stage, at: now, since: prev?.since ?? now, info: info ?? prev?.info ?? '', hidden: prev?.hidden, mem: memNow() });
}

/** El partido online terminó o se canceló bien: se borra la anotación. */
export function clearMatchStage() {
  try {
    localStorage.removeItem(MATCH_KEY);
  } catch {
    /* sin almacenamiento */
  }
}

function checkLastMatch() {
  const m = readMark();
  clearMatchStage();
  if (!m || Date.now() - m.at > MATCH_MAX_AGE_MS) return;
  // (18-12-2026, reportes: decía "8 s desde el emparejamiento" con 2,5 min de partido) se mide hasta el último latido, no hasta el inicio de la etapa
  const secs = Math.round(((m.alive ?? m.at) - m.since) / 1000);
  const stageSecs = Math.round((m.at - m.since) / 1000);
  crashReport(
    'cierre',
    `la app se cerró en el partido online, etapa ${m.stage} (viva hasta ${secs} s desde el emparejamiento; etapa desde los ${stageSecs} s)${m.hidden ? ', pasó a segundo plano' : ''} | ${m.info} | memoria: ${m.mem || '?'}`,
  );
}

/** Llamar tras installErrorGuard. */
export function installCrashWatch(game: Phaser.Game) {
  gameRef = game;
  checkLastMatch();
  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      const m = document.hidden ? readMark() : null;
      if (m && !m.hidden) writeMark({ ...m, hidden: true });
    });
  let lastFrame = -1;
  let lastFrameAt = performance.now();
  let blackSince = 0;
  const loadingSince = new Map<string, number>();
  /** último progreso visto de cada escena que carga: si avanza, el reloj de la carga vuelve a empezar */
  const loadingProgress = new Map<string, number>();
  setInterval(() => {
    // latido del partido online en curso (checkLastMatch): hasta cuándo estuvo viva la app
    const mk = readMark();
    if (mk) writeMark({ ...mk, alive: Date.now() });
    const now = performance.now();
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    if (!visible || !game.isBooted) {
      lastFrameAt = now;
      blackSince = 0;
      loadingSince.clear();
      loadingProgress.clear();
      return;
    }
    // 1) el bucle no avanza
    const frame = game.loop.frame;
    if (frame !== lastFrame) {
      lastFrame = frame;
      lastFrameAt = now;
    } else if (game.loop.running && now - lastFrameAt > FROZEN_MS) {
      crashReport('congelado', `sin cuadros ${Math.round((now - lastFrameAt) / 1000)} s`);
      if (!stuckSince) stuckSince = now;
      showStuck('congelado');
      return;
    }
    // 2) ninguna escena a la vista (pantalla negra) o una que no termina de cargar
    let scenes: Phaser.Scene[] = [];
    try {
      scenes = game.scene.getScenes(false);
    } catch {
      return;
    }
    // una escena que está cargando (Phaser.Scenes.LOADING = 3) no es pantalla negra: es la carga (la vigila el punto de abajo)
    const shown = scenes.some((s) => (s.sys.isActive() && s.sys.isVisible()) || s.sys.settings.status === 3);
    if (shown) blackSince = 0;
    else if (!blackSince) blackSince = now;
    else if (now - blackSince > BLACK_MS) {
      crashReport('negro', `ninguna escena visible ${Math.round((now - blackSince) / 1000)} s`);
      showStuck('negro');
    }
    for (const s of scenes) {
      hookLoader(s); // (15-12-2026) anota los archivos que fallan y cuándo empezó cada uno (diagnose)
      const key = s.sys.settings.key;
      // Phaser.Scenes.LOADING = 3
      if (s.sys.settings.status === 3) {
        const prog = s.load.progress ?? 0;
        const t0 = loadingProgress.get(key) !== prog ? now : loadingSince.get(key) ?? now; // avanza: el reloj vuelve a empezar
        loadingProgress.set(key, prog);
        loadingSince.set(key, t0);
        if (now - t0 > LOAD_MS) {
          crashReport('carga', `${key} sin avanzar ${Math.round((now - t0) / 1000)} s (${Math.round(prog * 100)} %)`);
          showStuck('carga');
        }
      } else {
        loadingSince.delete(key);
        loadingProgress.delete(key);
      }
    }
  }, 2000);
}
