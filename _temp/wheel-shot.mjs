import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/gift-chest-shots';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'wh-'));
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
await ev("localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); location.reload(); 1");
for (let k = 0; k < 60; k++) { await sleep(1000); if (await ev('!!window.__game')) break; }
await sleep(4000);
console.log(await ev(`import('/src/scenes/WheelScene.ts').then(mod => { const g = window.__game; if (!g.scene.getScene('Wheel')) g.scene.add('Wheel', mod.WheelScene, false); return 1; })`));
console.log(await ev(`(() => { const g = window.__game; const keys = g.scene.scenes.map(s => s.scene.key); const k = keys.find(x => /wheel|ruleta/i.test(x)); for (const s of g.scene.getScenes(true)) if (s.scene.key !== 'Menu') g.scene.stop(s.scene.key); g.scene.getScene('Menu').scene.launch(k, { index: 0 }); return k; })()`));
await sleep(3500);
await shot('wheel-0');
// dos toques de potencia
console.log(await ev(`(() => { const g = window.__game; const sc = g.scene.getScenes(true).find(s => /wheel/i.test(s.scene.key)); if (!sc) return 'sin escena'; sc.taps = (sc.taps ?? 0) + 1; sc.tapFx({ x: 360, y: 500 }); sc.taps++; sc.tapFx({ x: 360, y: 500 }); return 'taps ' + sc.taps; })()`));
await sleep(900);
await shot('wheel-1');
console.log(logs.slice(0, 10).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
