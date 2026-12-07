import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/ultiback-shots';
mkdirSync(OUT, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'ub-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} if (!page) await sleep(200); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 400)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const shot = async (n) => { const img = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${n}.png`, Buffer.from(img.result.data, 'base64')); };
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(2000);
// modo desarrollo y sin las ULTI ya reveladas
await ev(`(() => { localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object' && 'coins' in v && 'owned' in v) { v.tutorial = (v.tutorial || []).filter(t => !t.startsWith('shop-ulti-reveal')); localStorage.setItem(k, JSON.stringify(v)); } } catch {} } location.reload(); return 1; })()`);
for (let k = 0; k < 60; k++) { await sleep(1000); if (await ev('!!window.__game')) break; }
await sleep(4000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Shop'); return 1; })()`);
await sleep(4000);
// buscar la sección PODERES ULTI y desplazar hasta ella
console.log(await ev(`(() => { const sh = window.__game.scene.getScene('Shop'); const t = sh.body.list.find(o => o.text === 'PODERES ULTI'); if (!t) return 'sin titulo'; sh.setScroll(t.y - 90); return 'y ' + t.y; })()`));
await sleep(1500);
await shot('back');
// tocar la primera carta (clic real: la tienda ignora toques sobre la cabecera)
for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: 185, y: 215, button: 'left', clickCount: 1 });
for (const [i, w] of [[0, 250], [1, 230], [2, 200], [3, 900]]) { await sleep(w); await shot('reveal-' + i); }
console.log(logs.slice(0, 10).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
