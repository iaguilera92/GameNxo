// Muestra el clip del personaje en la demo de la ULTI (PERSONALIZAR) cada 80 ms. Uso: node --experimental-websocket ulti-demo-test.mjs http://localhost:5173/
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const url = process.argv[2] || 'http://localhost:5173/';
const ud = mkdtempSync(join(tmpdir(), 'ud-'));
const port = 21000 + Math.floor(Math.random() * 20000);
const proc = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=540,960', '--mute-audio', '--no-first-run', '--enable-gpu', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; const pend = new Map(); let id = 0;
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(d.error.message)) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const logs = [];
try {
  let tabs;
  for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {} await sleep(200); }
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? '').slice(0, 300)); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url }); await sleep(4000);
  await ev(`localStorage.setItem('gamenxo.devMode','1'); true`);
  await send('Page.reload');
  for (let i = 0; i < 80; i++) { await sleep(500); if (await ev(`!!(window.__game && window.__game.scene.isActive('Menu'))`).catch(() => false)) break; }
  await sleep(2000);
  await ev(`(() => { const g = window.__game; g.scene.stop('Menu'); g.scene.start('Customize'); return true; })()`);
  await sleep(4000);
  await ev(`(() => { const c = window.__game.scene.getScene('Customize'); c.openUltiDialog(); return true; })()`);
  const { writeFileSync: wf } = await import('node:fs');
  for (let i = 0; i < 70; i++) {
    await sleep(170);
    const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
    wf(`ud-${String(i).padStart(2, '0')}.jpg`, Buffer.from(r.data, 'base64'));
  }  console.log('err', logs.slice(0, 5));
} catch (e) { console.log('ERROR', e.message, logs.slice(0, 5)); } finally { try { ws?.close(); } catch {} proc.kill(); }
