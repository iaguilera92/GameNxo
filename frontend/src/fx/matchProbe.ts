import Phaser from 'phaser';

/**
 * (09-12-2026, usuario: "revisa en la partida qué gasta más recursos") MEDIDOR de la PARTIDA, solo si se pide: en la consola del navegador,
 * `localStorage.matchPerf = '1'` y recargar (o abrir con `?perf`). Sin eso no hace nada (ni se carga el envoltorio).
 *
 * Sin tocar el código de la partida: envuelve por fuera los métodos update / render / tick de MatchScene y de los objetos que cuelgan de ella
 * (pelota, botones, aura, red…) y mide, por cada uno, el tiempo PROPIO (sin lo que llama) y el total. Cada 10 s escribe en la consola
 * (prefijo [MATCH-PERF]) una tabla con lo que más tiempo se llevó por cuadro, y además:
 *   - de cada cuadro: update de todas las escenas, render en CPU y lo que queda de ESPERA (GPU / navegador);
 *   - objetos vivos (lista de la escena, visibles, Graphics, ADD, tweens, timers, texturas) y la BASURA de memoria por segundo (recolector);
 *   - cuadros lentos (> 33 ms) y su peor momento.
 * `window.__matchPerf` guarda todo (copy(JSON.stringify(__matchPerf)) para pasarlo).
 */
const LOG = '[MATCH-PERF]';
const REPORT_EVERY_MS = 10000;
const LONG_MS = 33.4;

export function matchPerfEnabled(): boolean {
  try {
    return localStorage.getItem('matchPerf') === '1' || (typeof location !== 'undefined' && /[?&]perf\b/.test(location.search));
  } catch {
    return false;
  }
}

interface Stat {
  n: number;
  self: number;
  incl: number;
  max: number;
}

/** claves de la escena que son de Phaser (sus propios plugins): no se envuelven */
const PHASER_KEYS = new Set([
  'sys', 'game', 'anims', 'cache', 'registry', 'sound', 'textures', 'events', 'cameras', 'add', 'make', 'scene', 'children', 'lights', 'data',
  'input', 'load', 'time', 'tweens', 'physics', 'matter', 'plugins', 'scale', 'renderer', 'facebook', 'cameras3d',
]);

export class MatchProbe {
  private readonly stats = new Map<string, Stat>();
  private readonly stack: number[] = [];
  private t0 = 0;
  private frames = 0;
  private gapSum = 0;
  private gapMax = 0;
  private long = 0;
  private stepSum = 0;
  private renderSum = 0;
  private tPre = 0;
  private tStep = 0;
  private tRender = 0;
  private stepMs = 0;
  private renderMs = 0;
  private lastPre = 0;
  private lastHeap = 0;
  private alloc = 0;
  private worst = { gap: 0, phase: '', at: 0, top: '' };
  private frameTop = new Map<string, number>();
  private readonly wrapped = new Set<string>();
  private readonly reports: unknown[] = [];
  private active = true;

  private readonly onPreStep = () => {
    this.tPre = performance.now();
    this.tStep = this.tPre;
  };
  private readonly onPostStep = () => {
    this.stepMs = performance.now() - this.tStep;
  };
  private readonly onPreRender = () => {
    this.tRender = performance.now();
  };
  private readonly onPostRender = () => {
    this.renderMs = performance.now() - this.tRender;
    this.frameDone();
  };

  /**
   * (09-12-2026) Graphics VISIBLES de la escena (también dentro de contenedores) con el largo de su lista de dibujo: Phaser los vuelve a triangular
   * ENTEROS en cada cuadro aunque no cambien (memoria-2.heapprofile: ~80 % de la basura era GraphicsWebGLRenderer + earcut). `nombre` = el campo de la
   * escena (o del objeto de la escena) que lo guarda. En la consola: __gfxReport()
   */
  gfxReport() {
    const names = new Map<unknown, string>();
    const sc = this.scene as unknown as Record<string, unknown>;
    for (const k of Object.keys(sc)) {
      if (PHASER_KEYS.has(k)) continue;
      const v = sc[k] as Record<string, unknown> | null;
      if (!v || typeof v !== 'object') continue;
      names.set(v, k);
      if (v instanceof Phaser.GameObjects.GameObject || Array.isArray(v)) continue;
      for (const k2 of Object.keys(v)) {
        const w = v[k2];
        if (w && typeof w === 'object' && !names.has(w)) names.set(w, `${k}.${k2}`);
      }
    }
    const rows: { nombre: string; comandos: number; profundidad: number; dentroDe: string }[] = [];
    const walk = (o: Phaser.GameObjects.GameObject, parent: string, visible: boolean) => {
      const x = o as unknown as { visible?: boolean; list?: Phaser.GameObjects.GameObject[]; commandBuffer?: unknown[]; depth?: number };
      const vis = visible && x.visible !== false;
      if (!vis) return;
      if (o instanceof Phaser.GameObjects.Graphics) rows.push({ nombre: names.get(o) ?? '(sin nombre)', comandos: x.commandBuffer?.length ?? 0, profundidad: Math.round(x.depth ?? 0), dentroDe: parent });
      if (Array.isArray(x.list)) for (const c of x.list) walk(c, names.get(o) ?? parent ?? '(contenedor)', vis);
    };
    for (const o of this.scene.children.list) walk(o, '', true);
    rows.sort((a, b) => b.comandos - a.comandos);
    console.log(`${LOG} Graphics visibles: ${rows.length} · comandos en total: ${rows.reduce((s, r) => s + r.comandos, 0)}`);
    console.table(rows.slice(0, 30));
    return rows;
  }

  constructor(private readonly scene: Phaser.Scene) {
    (window as unknown as { __gfxReport?: () => unknown }).__gfxReport = () => this.gfxReport();
    this.t0 = performance.now();
    const ev = scene.game.events;
    ev.on('prestep', this.onPreStep);
    ev.on('poststep', this.onPostStep);
    ev.on('prerender', this.onPreRender);
    ev.on('postrender', this.onPostRender);
    (window as unknown as { __matchPerf?: unknown }).__matchPerf = this.reports;
    console.log(`${LOG} medidor activo: cada ${REPORT_EVERY_MS / 1000} s sale la tabla de lo que más gasta (apagar: localStorage.removeItem('matchPerf'))`);
  }

  /** Envuelve `obj[key]` con la medición (una sola vez). */
  wrap(obj: unknown, key: string, label: string) {
    const o = obj as Record<string, unknown> | null;
    if (!o || typeof o[key] !== 'function' || this.wrapped.has(label)) return;
    const orig = o[key] as (...a: unknown[]) => unknown;
    if ((orig as { __probe?: boolean }).__probe) return;
    this.wrapped.add(label);
    const self = this;
    const f = function (this: unknown, ...args: unknown[]) {
      if (!self.active) return orig.apply(this, args);
      const t = performance.now();
      self.stack.push(0);
      try {
        return orig.apply(this, args);
      } finally {
        const d = performance.now() - t;
        const child = self.stack.pop() ?? 0;
        if (self.stack.length) self.stack[self.stack.length - 1] += d;
        self.rec(label, d, d - child);
      }
    };
    (f as unknown as { __probe: boolean }).__probe = true;
    o[key] = f;
  }

  /** Métodos de la escena (por nombre) y update / render / tick de cada objeto propio que cuelga de ella. */
  install(methods: readonly string[]) {
    const sc = this.scene as unknown as Record<string, unknown>;
    for (const m of methods) this.wrap(sc, m, `MatchScene.${m}`);
    for (const key of Object.keys(sc)) {
      if (PHASER_KEYS.has(key)) continue;
      const v = sc[key];
      if (!v || typeof v !== 'object' || v instanceof Phaser.GameObjects.GameObject || Array.isArray(v) || v instanceof Map || v instanceof Set) continue;
      const proto = Object.getPrototypeOf(v);
      if (!proto || proto === Object.prototype) continue;
      for (const m of ['update', 'render', 'tick', 'draw', 'frame', 'step']) {
        if (typeof (v as Record<string, unknown>)[m] === 'function') this.wrap(v, m, `${key}.${m}`);
      }
    }
  }

  private rec(label: string, d: number, self: number) {
    let s = this.stats.get(label);
    if (!s) this.stats.set(label, (s = { n: 0, self: 0, incl: 0, max: 0 }));
    s.n++;
    s.self += self;
    s.incl += d;
    if (d > s.max) s.max = d;
    this.frameTop.set(label, (this.frameTop.get(label) ?? 0) + self);
  }

  private frameDone() {
    const now = performance.now();
    const gap = this.lastPre ? this.tPre - this.lastPre : 0;
    this.lastPre = this.tPre;
    if (gap > 0) {
      this.frames++;
      this.gapSum += gap;
      this.stepSum += this.stepMs;
      this.renderSum += this.renderMs;
      if (gap > this.gapMax) this.gapMax = gap;
      if (gap > LONG_MS) this.long++;
      if (gap > this.worst.gap) {
        const top = [...this.frameTop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}ms`).join(' · ');
        this.worst = { gap, phase: String((this.scene as unknown as { phase?: string }).phase ?? ''), at: Math.round((now - this.t0) / 1000), top };
      }
    }
    this.frameTop.clear();
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (mem) {
      if (this.lastHeap && mem.usedJSHeapSize > this.lastHeap) this.alloc += mem.usedJSHeapSize - this.lastHeap; // si baja fue el recolector
      this.lastHeap = mem.usedJSHeapSize;
    }
    if (now - this.t0 >= REPORT_EVERY_MS) this.report(now);
  }

  private objects() {
    const sc = this.scene;
    const list = sc.children.list as Phaser.GameObjects.GameObject[];
    let visible = 0;
    let gfx = 0;
    let add = 0;
    const types: Record<string, number> = {};
    for (const o of list) {
      const x = o as unknown as { visible: boolean; blendMode: number };
      types[o.type] = (types[o.type] ?? 0) + 1;
      if (x.visible) visible++;
      if (o.type === 'Graphics') gfx++;
      if (x.blendMode === Phaser.BlendModes.ADD) add++;
    }
    return {
      objetos: list.length,
      visibles: visible,
      Graphics: gfx,
      ADD: add,
      tweens: sc.tweens.getTweens().length,
      timers: (sc.time as unknown as { _active?: unknown[] })._active?.length ?? -1,
      texturas: Object.keys(sc.textures.list).length,
      tipos: types,
    };
  }

  private report(now: number) {
    const secs = (now - this.t0) / 1000;
    const f = Math.max(1, this.frames);
    const fmt = (v: number) => Math.round(v * 100) / 100;
    const rows = [...this.stats.entries()]
      .sort((a, b) => b[1].self - a[1].self)
      .slice(0, 16)
      .map(([name, s]) => ({
        trozo: name,
        'ms/cuadro (propio)': fmt(s.self / f),
        'ms/cuadro (con lo que llama)': fmt(s.incl / f),
        'máx ms': fmt(s.max),
        'llamadas/s': Math.round(s.n / secs),
      }));
    const avgGap = this.gapSum / f;
    const step = this.stepSum / f;
    const render = this.renderSum / f;
    const wait = Math.max(0, avgGap - step - render);
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const obj = this.objects();
    const summary = {
      segundos: Math.round(secs),
      cuadros: this.frames,
      'ms/cuadro': fmt(avgGap),
      fps: Math.round(1000 / Math.max(1, avgGap)),
      'update ms': fmt(step),
      'render CPU ms': fmt(render),
      'espera ms (GPU/navegador)': fmt(wait),
      'lentos >33ms': this.long,
      'peor cuadro ms': fmt(this.gapMax),
      'basura MB/s': fmt(this.alloc / 1048576 / secs),
      'memoria MB': heap ? Math.round(heap.usedJSHeapSize / 1048576) : -1,
    };
    console.group(`${LOG} ${Math.round((now - this.t0) / 1000)} s · fase ${(this.scene as unknown as { phase?: string }).phase ?? '?'}`);
    console.table([summary]);
    console.log('Lo que más gasta (tiempo PROPIO por cuadro):');
    console.table(rows);
    console.log('Objetos vivos:', { ...obj, tipos: undefined });
    console.log('Por tipo:', obj.tipos);
    if (this.worst.gap > 0) console.log(`Peor cuadro: ${this.worst.gap.toFixed(0)} ms a los ${this.worst.at} s en fase ${this.worst.phase} · lo mayor: ${this.worst.top || '—'}`);
    const top = rows[0];
    const verdict: string[] = [];
    if (top) verdict.push(`Lo que más consume de tu código: "${top.trozo}" (${top['ms/cuadro (propio)']} ms por cuadro).`);
    if (wait > avgGap * 0.5 && avgGap > 17) verdict.push(`La ESPERA es el ${Math.round((wait / avgGap) * 100)}% del cuadro: el cuello es la GPU / el navegador (muchos objetos o capas ADD, texturas grandes), no el JavaScript.`);
    else if (render > step) verdict.push('Pesa más el dibujo (render CPU) que el update: muchos objetos visibles o cambios de textura / mezcla.');
    if (this.alloc / 1048576 / secs > 5) verdict.push(`Mucha BASURA de memoria (${fmt(this.alloc / 1048576 / secs)} MB/s): el recolector da tirones; hay objetos que se crean en cada cuadro.`);
    if (obj.objetos > 400) verdict.push(`${obj.objetos} objetos en la escena: revisar los que no se destruyen.`);
    console.log(`VEREDICTO\n - ${verdict.join('\n - ') || 'sin problemas claros'}`);
    console.groupEnd();
    this.reports.push({ summary, rows, objetos: { ...obj, tipos: obj.tipos }, peor: this.worst });
    // reinicia la ventana
    this.stats.clear();
    this.t0 = now;
    this.frames = 0;
    this.gapSum = this.gapMax = this.stepSum = this.renderSum = this.alloc = 0;
    this.long = 0;
    this.worst = { gap: 0, phase: '', at: 0, top: '' };
  }

  destroy() {
    this.active = false;
    const ev = this.scene.game.events;
    ev.off('prestep', this.onPreStep);
    ev.off('poststep', this.onPostStep);
    ev.off('prerender', this.onPreRender);
    ev.off('postrender', this.onPostRender);
  }
}

/** Métodos de MatchScene que se miden (los de update / render / tick de la partida). */
export const MATCH_PROBE_METHODS = [
  'update', 'updateHud', 'updateShadowRun', 'updateDashHit', 'updateDashSprint', 'updateSlowDash', 'updateSlowmoHit', 'updateSmashGlow', 'updateFacing',
  'updateCharge', 'updateTimingRing', 'renderActors', 'renderActorPose', 'renderPetFollower', 'renderPet', 'renderCharge', 'renderServeAim',
  'renderZoneFx', 'tickLegend', 'tickResistAura', 'tickServeJump', 'tickServeClock', 'tickRallyClock', 'tickBallPulse', 'tickRivalComboCue',
  'tickRemoteComboFx', 'tickPowerUiDim', 'tickGuide', 'tickDogDef', 'tickRemate', 'tickRemateFall', 'tickBotRemate', 'tickComboPause', 'tickDuel',
  'syncAbilityLock', 'netSendState', 'netBotTick', 'netBotFlyTick', 'netPingTick', 'netFlushHit', 'drawSpeedLines', 'drawRallyDanger', 'drawRacketArrow',
  'drawRivalAim', 'drawRivalSpin', 'drawPrecisionAim', 'drawRainbowAim', 'drawComboGesture', 'drawRemateAim', 'drawRemateRing',
] as const;
