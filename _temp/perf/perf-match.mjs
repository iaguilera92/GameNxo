// Prueba de rendimiento de un partido 1v1 (Chrome + CDP, sin dependencias). Uso (Node 20):
//   node --experimental-websocket perf-match.mjs <url> <segundos> <salida.json> [gpu|sw] [estrangulamiento CPU, 4 = 4x mas lento]
// Arranca un Chrome aparte (perfil temporal), abre el juego en desarrollo, lanza un partido contra el bot con AUTO activado y mide:
//   cuadros (rAF), llamadas de dibujo y cambios de textura/programa/framebuffer (WebGL), objetos de Phaser por tipo y origen,
//   subidas de texturas, memoria de texturas, memoria JS y un perfil de CPU (muestreo cada 1 ms) por funcion, archivo y pila.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, secs = '60', out = 'perf.json', glMode = 'gpu', throttle = '4'] = process.argv.slice(2);
const chromePath = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'perf-'));
const port = 21000 + Math.floor(Math.random() * 20000);
const flags = [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=540,960', '--enable-precise-memory-info',
  '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--no-first-run', '--mute-audio',
];
if (glMode === 'gpu') flags.push('--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11');
const proc = spawn(chromePath, [...flags, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
const pend = new Map();
let id = 0;
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id;
  pend.set(i, (d) => (d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result)));
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};

const INSTR = String.raw`(() => {
  const S = (window.__perf = { draw: 0, drawFrame: 0, tex: 0, texBytes: 0, texSub: 0, buf: 0, bufBytes: 0, prog: 0, fbo: 0, bindTex: 0, frames: [], dc: [], swaps: [], t0: 0, long: 0, longMs: 0, cur: 0 });
  const wrap = (proto, name, fn) => { const o = proto[name]; if (!o) return; proto[name] = function (...a) { fn(a); return o.apply(this, a); }; };
  for (const P of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!P) continue;
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) wrap(P, n, () => { S.draw++; S.drawFrame++; });
    wrap(P, 'texImage2D', (a) => { S.tex++; const w = a.length >= 9 ? a[3] : (a[5] && (a[5].width || a[5].videoWidth)) || 0; const h = a.length >= 9 ? a[4] : (a[5] && (a[5].height || a[5].videoHeight)) || 0; S.texBytes += w * h * 4; });
    wrap(P, 'texSubImage2D', () => { S.texSub++; });
    wrap(P, 'bufferData', (a) => { S.buf++; S.bufBytes += (a[1] && a[1].byteLength) || 0; });
    wrap(P, 'bufferSubData', (a) => { S.buf++; S.bufBytes += (a[2] && a[2].byteLength) || 0; });
    wrap(P, 'useProgram', () => { S.prog++; S.cur++; });
    wrap(P, 'bindFramebuffer', () => { S.fbo++; });
    wrap(P, 'bindTexture', () => { S.bindTex++; });
  }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { S.long++; S.longMs += e.duration; } }).observe({ entryTypes: ['longtask'] });
  let last = performance.now();
  const tick = (t) => {
    if (S.t0) { S.frames.push(t - last); S.dc.push(S.drawFrame); S.swaps.push(S.cur); }
    S.drawFrame = 0; S.cur = 0; last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__perfObjs = () => {
    const g = window.__game; const sc = g && g.scene.getScene('Match'); if (!sc) return null;
    const h = {}; const org = {}; let total = 0, texts = 0, textChars = 0, cmds = 0, shapes = 0;
    const SHAPES = new Set(['Ellipse', 'Arc', 'Rectangle', 'Star', 'Line', 'Polygon', 'Triangle', 'Curve', 'Grid', 'IsoBox', 'IsoTriangle']);
    const walk = (list, vis) => {
      for (const o of list) {
        total++;
        const v = vis && o.visible && (o.alpha === undefined || o.alpha > 0);
        const k = o.type + (v ? '' : '(oculto)'); h[k] = (h[k] || 0) + 1;
        if (v) {
          const isG = o.type === 'Graphics', isT = o.type === 'Text', isS = SHAPES.has(o.type), isP = o.type === 'ParticleEmitter';
          if (isG || isT || isS || isP) {
            const key = o.type + ' ' + (o.__o || '?');
            const e = (org[key] = org[key] || { n: 0, cmd: 0 });
            e.n++;
            if (isG) { const c = (o.commandBuffer && o.commandBuffer.length) || 0; e.cmd += c; cmds += c; }
            if (isT) { texts++; textChars += (o.text || '').length; }
            if (isS) shapes++;
          }
        }
        if (o.type === 'Container' && o.list) walk(o.list, v);
      }
    };
    walk(sc.children.list, true);
    return { total, byType: h, org, cmds, shapes, tweens: sc.tweens.getTweens().length, timers: (sc.time._active && sc.time._active.length) || 0, texts, textChars, phase: sc.phase };
  };
})();`;

const MARK = String.raw`(() => {
  const sc = window.__game.scene.getScenes(true)[0]; const P = Object.getPrototypeOf(sc.add);
  for (const n of ['graphics', 'text', 'particles', 'ellipse', 'circle', 'rectangle', 'star', 'container', 'image', 'sprite', 'arc', 'line', 'polygon', 'triangle']) {
    const o = P[n]; if (!o) continue;
    P[n] = function (...a) {
      const r = o.apply(this, a);
      try { const st = new Error().stack.split('\n'); const f = st.find((l) => l.includes('/src/')) || ''; r.__o = f.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+/, '').replace(/\?t=\d+/, ''); } catch (e) {}
      return r;
    };
  }
  return true;
})()`;

function aggregateProfile(profile) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const self = new Map();
  const total = profile.timeDeltas.reduce((a, b) => a + b, 0);
  for (let i = 0; i < profile.samples.length; i++) self.set(profile.samples[i], (self.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
  const fileOf = (cf) => (cf.url || '(nativo)').replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').replace('/node_modules/.vite/deps/', '');
  const nameOf = (n) => `${n.callFrame.functionName || '(anonima)'} ${fileOf(n.callFrame)}:${n.callFrame.lineNumber + 1}`;
  const byFn = new Map(); const byFile = new Map(); const stacks = new Map();
  for (const [nid, t] of self) {
    const n = nodes.get(nid); const key = nameOf(n); const file = fileOf(n.callFrame);
    byFn.set(key, (byFn.get(key) || 0) + t);
    byFile.set(file, (byFile.get(file) || 0) + t);
    const chain = []; let p = parent.get(nid);
    for (let d = 0; d < 6 && p; d++) { const pn = nodes.get(p); if (pn.callFrame.functionName) chain.push(`${pn.callFrame.functionName} ${fileOf(pn.callFrame).split('/').pop()}:${pn.callFrame.lineNumber + 1}`); p = parent.get(p); }
    const sk = `${key} <= ${chain.join(' <= ')}`;
    stacks.set(sk, (stacks.get(sk) || 0) + t);
  }
  const incl = new Map(); const memo = new Map();
  const sub = (nid) => { if (memo.has(nid)) return memo.get(nid); let s = self.get(nid) || 0; for (const c of nodes.get(nid).children || []) s += sub(c); memo.set(nid, s); return s; };
  for (const n of profile.nodes) { const key = nameOf(n); incl.set(key, (incl.get(key) || 0) + sub(n.id)); }
  const top = (m, n, skip = []) => [...m.entries()].filter(([k]) => !skip.some((s) => k.startsWith(s))).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ k, ms: Math.round(v / 1000), pct: +((v / total) * 100).toFixed(1) }));
  const idle = byFn.get('(idle) (nativo):0') || 0;
  return { totalMs: Math.round(total / 1000), idleMs: Math.round(idle / 1000), busyMs: Math.round((total - idle) / 1000), fn: top(byFn, 30), file: top(byFile, 16), stacks: top(stacks, 14, ['(idle)']), inclusive: top(incl, 40, ['(root)', '(idle)', '(program)']) };
}

const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : 0; };
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
    if (!page) await sleep(250);
  }
  if (!page) throw new Error('no se pudo abrir Chrome');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  await send('Page.enable'); await send('Runtime.enable'); await send('Profiler.enable'); await send('Performance.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INSTR });
  await send('Page.navigate', { url });
  for (let i = 0; i < 240; i++) {
    const ok = await evalJs(`!!(window.__game && window.__game.scene.getScenes(true).some(s => s.sys.settings.key !== 'Boot'))`).catch(() => false);
    if (ok) break;
    await sleep(500);
  }
  await sleep(1500);
  const gpu = await evalJs(`(() => { const c = document.createElement('canvas'); const gl = c.getContext('webgl'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'sin dato'; })()`);
  console.log('GPU:', gpu, '| CPU x', throttle);
  if (Number(throttle) > 1) await send('Emulation.setCPUThrottlingRate', { rate: Number(throttle) });
  await evalJs(MARK);
  await evalJs(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) if (s.sys.settings.key !== 'Match') g.scene.stop(s.sys.settings.key); g.scene.start('Match', { botName: 'Prueba', rivalLevel: 8 }); return true; })()`);
  let ready = false;
  for (let i = 0; i < 240 && !ready; i++) {
    ready = await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); return !!(s && s.sys.isActive() && s.phase && !s.entering); })()`).catch(() => false);
    if (!ready) await sleep(500);
  }
  console.log('partido listo:', ready);
  await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); s.autoPlay = true; if (s.score) s.score.shortMatch = false; return true; })()`);
  if (process.env.PERF_HIDE) {
    const n = await evalJs(`(() => { const sc = window.__game.scene.getScene('Match'); let c = 0; const key = ${JSON.stringify(process.env.PERF_HIDE)}; const walk = (l) => { for (const o of l) { if (o.__o && key.split('|').some((k) => o.__o.includes(k))) { o.setVisible(false); c++; } if (o.type === 'Container' && o.list) walk(o.list); } }; walk(sc.children.list); return c; })()`).catch((e) => 'ERROR ' + e.message);
    console.log('ocultos por PERF_HIDE:', n);
  }
  if (process.env.PERF_CHARGETEST) {
    const errors = [];
    ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); });
    const r = await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); const c = s.chargeSprite; const out = {}; const step = (n, dt) => { for (let i = 0; i < n; i++) c.render(dt, 360, 900, 1, 100); }; const img = c.img;
      c.use('time'); c.setCharge(0.2); step(30, 0.016); out.inicio = { vis: img.visible, scale: +img.scaleX.toFixed(3), frame: String(img.frame.name) };
      c.setCharge(1); step(120, 0.016); out.maximo = { vis: img.visible, scale: +img.scaleX.toFixed(3), frame: String(img.frame.name) };
      c.setCharge(null); step(5, 0.016); out.soltando = { vis: img.visible, alpha: +img.alpha.toFixed(2) };
      step(30, 0.016); out.fin = { vis: img.visible };
      c.use('fire'); c.setCharge(0.5); step(10, 0.016); out.fuego = { vis: img.visible, frame: String(img.frame.name) }; c.setCharge(null); step(30, 0.016); out.fuegoFin = { vis: img.visible };
      return out; })()`);
    console.log(JSON.stringify(r));
    console.log('errores:', errors.length, errors.slice(0, 3).join(' || '));
    proc.kill();
    await sleep(500);
    process.exit(0);
  }
  if (process.env.PERF_MEMTEST) {
    // retratos y fondo del menu: se liberan en el partido y vuelven al pedir el Menu (y no hay errores en consola)
    const errors = [];
    ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' ')); });
    const mem = () => evalJs(`(() => { const g = window.__game; let total = 0; const ports = []; for (const k of g.textures.getTextureKeys()) { const t = g.textures.get(k); const s = t.source && t.source[0]; total += (s ? s.width * s.height * 4 : 0); if (k.startsWith('portrait-')) ports.push(k); } return { mb: +(total / 1048576).toFixed(1), portraits: ports.sort().join(','), menuBg: g.textures.exists('menu-bg'), skin: window.__game.scene.getScene('Match').skinOf(window.__game.scene.getScene('Match').player) + '/' + window.__game.scene.getScene('Match').skinOf(window.__game.scene.getScene('Match').bot) }; })()`);
    console.log('partido (recien empezado):', JSON.stringify(await mem()));
    await sleep(2500);
    console.log('partido (+2,5 s)         :', JSON.stringify(await mem()));
    await evalJs(`(() => { const g = window.__game; g.scene.stop('Match'); g.scene.start('Menu'); return true; })()`);
    for (let i = 0; i < 40; i++) { await sleep(500); const ok = await evalJs(`window.__game.scene.isActive('Menu') && !window.__game.load?.isLoading?.()`).catch(() => false); if (ok && i > 4) break; }
    await sleep(2000);
    const after = await evalJs(`(() => { const g = window.__game; const ports = g.textures.getTextureKeys().filter((k) => k.startsWith('portrait-')).sort().join(','); return { portraits: ports, menuBg: g.textures.exists('menu-bg') }; })()`);
    console.log('menu (tras volver)       :', JSON.stringify(after));
    console.log('errores:', errors.length, errors.slice(0, 4).join(' || '));
    proc.kill();
    await sleep(500);
    process.exit(0);
  }
  if (process.env.PERF_NETTEST) {
    // la red ondula al recibir un golpe (se ve el Graphics) y vuelve a la textura al quedar quieta; ademas busca errores en consola
    await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); s.autoPlay = false; return true; })()`);
    const st = () => evalJs(`(() => { const n = window.__game.scene.getScene('Match').netView; return { g: n.g.visible, rest: n.rest.visible }; })()`);
    const before = await st();
    await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); s.netView.hit(0, 20, 500); s.netView.brush(60, 400); return true; })()`);
    await sleep(250);
    const during = await st();
    await sleep(1600);
    const after = await st();
    console.log('red antes', JSON.stringify(before), 'durante', JSON.stringify(during), 'despues', JSON.stringify(after));
    proc.kill();
    await sleep(500);
    process.exit(0);
  }
  if (process.env.PERF_NETSHOT) {
    // comparacion visual de la red: textura en reposo (A) contra el Graphics vectorial (B), sin partido en marcha (AUTO apagado)
    await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); s.autoPlay = false; return true; })()`);
    await sleep(3000);
    const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); };
    await shot(process.env.PERF_NETSHOT + '-A.png');
    await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); const n = s.netView; n.g.setVisible(true); n.rest.setVisible(false); return true; })()`);
    await sleep(400);
    await shot(process.env.PERF_NETSHOT + '-B.png');
    console.log('capturas listas');
    proc.kill();
    await sleep(500);
    process.exit(0);
  }
  await sleep(5000);
  const m0 = await send('Performance.getMetrics');
  await evalJs(`(() => { const S = window.__perf; S.t0 = performance.now(); for (const k of ['frames', 'dc', 'swaps']) S[k].length = 0; for (const k of ['draw', 'tex', 'texBytes', 'texSub', 'buf', 'bufBytes', 'prog', 'fbo', 'bindTex', 'long', 'longMs']) S[k] = 0; return true; })()`);
  await send('Profiler.setSamplingInterval', { interval: 1000 });
  await send('Profiler.start');
  const objSamples = [];
  const startedAt = Date.now();
  const end = startedAt + Number(secs) * 1000;
  let overStreak = 0;
  const heap0 = await evalJs(`performance.memory.usedJSHeapSize`);
  while (Date.now() < end) {
    const o = await evalJs(`window.__perfObjs && window.__perfObjs()`).catch(() => null);
    if (o) { objSamples.push(o); overStreak = o.phase === 'over' ? overStreak + 1 : 0; if (overStreak >= 2) { console.log('el partido termino: se corta la medicion'); break; } }
    await sleep(1000);
  }
  const { profile } = await send('Profiler.stop');
  const m1 = await send('Performance.getMetrics');
  const heap1 = await evalJs(`performance.memory.usedJSHeapSize`);
  const perf = await evalJs(`(() => { const S = window.__perf; return { frames: S.frames, dc: S.dc, swaps: S.swaps, draw: S.draw, tex: S.tex, texBytes: S.texBytes, texSub: S.texSub, buf: S.buf, bufBytes: S.bufBytes, prog: S.prog, fbo: S.fbo, bindTex: S.bindTex, long: S.long, longMs: S.longMs }; })()`);
  const texMem = await evalJs(`(() => { const g = window.__game; const rows = []; let total = 0; for (const k of g.textures.getTextureKeys()) { const t = g.textures.get(k); const src = t.source && t.source[0]; const w = (src && src.width) || 0, h = (src && src.height) || 0; const b = w * h * 4 * ((t.source && t.source.length) || 1); total += b; rows.push([k, w, h, b]); } rows.sort((a, b) => b[3] - a[3]); return { total, count: rows.length, top: rows.slice(0, 12), all: rows }; })()`);
  const match = await evalJs(`(() => { const s = window.__game.scene.getScene('Match'); return { phase: s.phase, score: JSON.stringify(s.score).slice(0, 130), fpsActual: window.__game.loop.actualFps }; })()`);
  const metric = (m, n) => (m.metrics.find((x) => x.name === n) || { value: 0 }).value;
  const dur = Math.max(1, (Date.now() - startedAt) / 1000);
  const f = perf.frames;
  const objAvg = {};
  for (const o of objSamples) for (const [k, v] of Object.entries(o.byType)) objAvg[k] = (objAvg[k] || 0) + v / objSamples.length;
  const orgAcc = {};
  for (const o of objSamples) for (const [k, v] of Object.entries(o.org || {})) { const e = (orgAcc[k] = orgAcc[k] || { n: 0, cmd: 0 }); e.n += v.n / objSamples.length; e.cmd += v.cmd / objSamples.length; }
  const report = {
    gpu, estrangulamientoCPU: Number(throttle), segundos: dur, partido: match,
    cuadros: { n: f.length, fpsMedio: +(f.length / dur).toFixed(1), msMedio: +avg(f).toFixed(2), p50: +pct(f, 50).toFixed(1), p95: +pct(f, 95).toFixed(1), p99: +pct(f, 99).toFixed(1), max: +Math.max(...f).toFixed(1), sobre20ms: f.filter((x) => x > 20).length, sobre33ms: f.filter((x) => x > 33.4).length, sobre50ms: f.filter((x) => x > 50).length },
    webgl: { drawPorCuadro: +avg(perf.dc).toFixed(1), drawMax: Math.max(...perf.dc), cambiosProgramaPorCuadro: +avg(perf.swaps).toFixed(1), subidasTexturaPorSeg: +(perf.tex / dur).toFixed(2), mbTexturaPorSeg: +(perf.texBytes / dur / 1048576).toFixed(2), kbBufferPorCuadro: +((perf.bufBytes / Math.max(1, f.length)) / 1024).toFixed(1), framebufferPorCuadro: +(perf.fbo / Math.max(1, f.length)).toFixed(1), bindTexPorCuadro: +(perf.bindTex / Math.max(1, f.length)).toFixed(1) },
    longTasks: { n: perf.long, msTotal: Math.round(perf.longMs) },
    graficosPorOrigen: Object.entries(orgAcc).sort((a, b) => b[1].cmd - a[1].cmd || b[1].n - a[1].n).slice(0, 18).map(([k, v]) => ({ k, vistos: +v.n.toFixed(1), comandosGraphics: Math.round(v.cmd) })),
    comandosGraphicsMedio: Math.round(avg(objSamples.map((o) => o.cmds || 0))), formasMedio: +avg(objSamples.map((o) => o.shapes || 0)).toFixed(1),
    objetos: { totalMedio: +avg(objSamples.map((o) => o.total)).toFixed(0), totalMax: Math.max(...objSamples.map((o) => o.total)), tweensMedio: +avg(objSamples.map((o) => o.tweens)).toFixed(1), tweensMax: Math.max(...objSamples.map((o) => o.tweens)), timersMedio: +avg(objSamples.map((o) => o.timers)).toFixed(1), textosMedio: +avg(objSamples.map((o) => o.texts)).toFixed(1), porTipoMedio: Object.fromEntries(Object.entries(objAvg).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, +v.toFixed(1)])) },
    gruposTexturas: (() => { const g = {}; for (const [k, , , b] of texMem.all) { const key = k.replace(/-v2$/, '').split('-').slice(0, 2).join('-'); g[key] = g[key] || { n: 0, mb: 0 }; g[key].n++; g[key].mb += b / 1048576; } return Object.entries(g).sort((a, b) => b[1].mb - a[1].mb).slice(0, 22).map(([k, v]) => k + ' x' + v.n + ' ' + v.mb.toFixed(1) + 'MB'); })(),
    memoria: { heapMB0: +(heap0 / 1048576).toFixed(1), heapMB1: +(heap1 / 1048576).toFixed(1), texturasMB: +(texMem.total / 1048576).toFixed(1), texturas: texMem.count, topTexturas: texMem.top.map(([k, w, h, b]) => `${k} ${w}x${h} ${(b / 1048576).toFixed(1)}MB`) },
    cpu: { scriptMs: Math.round((metric(m1, 'ScriptDuration') - metric(m0, 'ScriptDuration')) * 1000), taskMs: Math.round((metric(m1, 'TaskDuration') - metric(m0, 'TaskDuration')) * 1000) },
    perfil: aggregateProfile(profile),
  };
  writeFileSync(out, JSON.stringify(report, null, 1));
  console.log(JSON.stringify({ gpu: report.gpu, cpuX: report.estrangulamientoCPU, partido: report.partido, cuadros: report.cuadros, webgl: report.webgl, longTasks: report.longTasks, objetos: report.objetos, memoria: { heapMB0: report.memoria.heapMB0, heapMB1: report.memoria.heapMB1, texturasMB: report.memoria.texturasMB, texturas: report.memoria.texturas }, cpu: report.cpu, perfil: { totalMs: report.perfil.totalMs, idleMs: report.perfil.idleMs, busyMs: report.perfil.busyMs } }, null, 1));
  console.log('--- Texturas por grupo'); for (const r of report.gruposTexturas) console.log(r);
  console.log('--- CPU por archivo');
  for (const r of report.perfil.file) console.log(String(r.pct).padStart(5), '%', String(r.ms).padStart(6), 'ms', r.k);
  console.log('--- Graphics / Text / formas visibles por origen (promedio). Comandos Graphics medios:', report.comandosGraphicsMedio, '| formas medias:', report.formasMedio);
  for (const r of report.graficosPorOrigen) console.log(String(r.vistos).padStart(6), 'vistos', String(r.comandosGraphics).padStart(7), 'cmd', r.k);
  console.log('--- Pilas de las funciones mas caras (tiempo propio)');
  for (const r of report.perfil.stacks) console.log(String(r.pct).padStart(5), '%', r.k);
  console.log('--- Inclusivo (funcion y todo lo que llama)');
  for (const r of report.perfil.inclusive) console.log(String(r.pct).padStart(5), '%', String(r.ms).padStart(6), 'ms', r.k);
  console.log('--- CPU por funcion (tiempo propio)');
  for (const r of report.perfil.fn) console.log(String(r.pct).padStart(5), '%', String(r.ms).padStart(6), 'ms', r.k);
} finally {
  try { ws && ws.close(); } catch {}
  proc.kill();
  await sleep(500);
  try { rmSync(ud, { recursive: true, force: true }); } catch {}
}
process.exit(0);
