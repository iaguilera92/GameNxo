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
const FROZEN_MS = 6000;
const BLACK_MS = 8000;
const LOAD_MS = 20000;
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

/** guarda y (una vez por motivo) manda un reporte automático */
export function crashReport(kind: string, detail: string) {
  const line = `[auto ${kind}] ${detail} | escenas=${scenesNow()}`;
  saveLocal(line);
  const key = `${kind}|${detail.slice(0, 60)}`;
  if (sent.has(key) || reports >= MAX_REPORTS) return;
  sent.add(key);
  reports++;
  queueAutoReport(line);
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
type MatchMark = { stage: string; at: number; since: number; info: string; hidden?: boolean; mem?: string };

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
  const secs = Math.round((m.at - m.since) / 1000);
  crashReport(
    'cierre',
    `la app se cerró en el partido online, etapa ${m.stage} (${secs} s desde el emparejamiento)${m.hidden ? ', pasó a segundo plano' : ''} | ${m.info} | memoria: ${m.mem || '?'}`,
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
  setInterval(() => {
    const now = performance.now();
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    if (!visible || !game.isBooted) {
      lastFrameAt = now;
      blackSince = 0;
      loadingSince.clear();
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
    const shown = scenes.some((s) => s.sys.isActive() && s.sys.isVisible());
    if (shown) blackSince = 0;
    else if (!blackSince) blackSince = now;
    else if (now - blackSince > BLACK_MS) {
      crashReport('negro', `ninguna escena visible ${Math.round((now - blackSince) / 1000)} s`);
      showStuck('negro');
    }
    for (const s of scenes) {
      const key = s.sys.settings.key;
      // Phaser.Scenes.LOADING = 3
      if (s.sys.settings.status === 3) {
        const t0 = loadingSince.get(key) ?? now;
        loadingSince.set(key, t0);
        if (now - t0 > LOAD_MS) {
          crashReport('carga', `${key} cargando ${Math.round((now - t0) / 1000)} s (${Math.round((s.load.progress ?? 0) * 100)} %)`);
          showStuck('carga');
        }
      } else loadingSince.delete(key);
    }
  }, 2000);
}
