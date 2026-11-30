import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/hitdbg-shots';
mkdirSync(OUT, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'smoke-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} if (!page) await sleep(200); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const hits = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.consoleAPICalled') { const t = d.params.args.map((a) => a.value ?? a.description ?? '').join(' '); if (t.startsWith('[hit]')) hits.push(t); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(3000);
await ev("localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('dev.hitDebug','1'); localStorage.setItem('dev.hitDebugPause','1'); location.reload(); 1");
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(4000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Match', { botName: 'Bot', rivalLevel: 8 }); return 1; })()`);
await sleep(8000);
const N = Number(process.argv[2] ?? 10);
let shots = 0;
for (let t = 0; t < 400 && shots < N; t++) {
  const st = await ev("(() => { const m = window.__game.scene.getScene('Match'); if (!m.autoPlay) { m.autoPlay = true; m.autoServeT = 0; } return m.sys.isPaused() ? 'p' : 'r'; })()");
  if (st === 'p') {
    await sleep(150);
    const img = await send('Page.captureScreenshot', { format: 'png' });
    shots++;
    writeFileSync(`${OUT}/hit-${shots}.png`, Buffer.from(img.result.data, 'base64'));
    console.log(shots, hits[hits.length - 1]);
    await ev('window.__hitResume && window.__hitResume(); 1');
  }
  await sleep(120);
}
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
