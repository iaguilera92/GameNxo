import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'smoke-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} if (!page) await sleep(200); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = []; const hits = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 400));
  if (d.method === 'Runtime.consoleAPICalled') { const t = d.params.args.map((a) => a.value ?? a.description ?? '').join(' '); if (t.startsWith('[hit')) hits.push(t); else if (d.params.type === 'error') logs.push('error ' + t.slice(0, 300)); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(3000);
await ev("localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('dev.hitDebug','1'); location.reload(); 1");
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(4000);
console.log('activas:', await ev('window.__game.scene.getScenes(true).map(s => s.scene.key).join(",")'));
const SECS = Number(process.argv[2] ?? 90);
const lvl = Number(process.argv[3] ?? 8);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Match', { botName: 'Bot', rivalLevel: ${lvl} }); return 1; })()`);
await sleep(8000);
console.log('match:', await ev("(() => { const m = window.__game.scene.getScene('Match'); return JSON.stringify({ act: m.sys.isActive(), tut: m.tutorial, guide: !!m.guide, phase: m.phase, dbg: !!m.hitDbg }); })()"));
await sleep(4000);
const r = await ev(`new Promise((res) => { const m = window.__game.scene.getScene('Match'); const a = m.player; const ox = a.x, oy = a.y; a.x += 0; a.y += 60; m.snapVisFrom(a, ox, oy, 80); const out = []; const t0 = performance.now(); const tick = () => { out.push(Math.round(performance.now() - t0) + 'ms dibujo-logica=' + Math.round(a.ch.x - m.constructor.name.length * 0 - (a.ch.x - a.ch.x)) ); const p = window.__proj ? 0 : 0; out[out.length-1] = Math.round(performance.now() - t0) + 'ms resto=' + JSON.stringify(m.snapVisRest(a)); if (performance.now() - t0 < 150) requestAnimationFrame(tick); else res(out.join(' | ')); }; requestAnimationFrame(tick); })`);
console.log(r);const rows = await ev("JSON.stringify(window.__hitSummary ? window.__hitSummary() : [])");
const all = await ev('JSON.stringify(window.__hitLog ?? [])');
writeFileSync('c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/hitlog.json', all ?? '[]');
console.log(hits.slice(0, 200).join('\n'));
console.log(rows);
console.log(logs.slice(0, 20).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });

