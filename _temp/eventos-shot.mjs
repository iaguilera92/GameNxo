import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/eventos-shots';
mkdirSync(OUT, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'ev-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} if (!page) await sleep(200); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 500));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push('ERR ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const shot = async (n) => { const img = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${n}.png`, Buffer.from(img.result.data, 'base64')); };
const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(2000);
await ev(`(() => { localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); location.reload(); return 1; })()`);
for (let k = 0; k < 60; k++) { await sleep(1000); if (await ev('!!window.__game')) break; }
await sleep(5000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Eventos'); return 1; })()`);
await sleep(2500);
await shot('1-lista');
// JUGAR (botón a top + 378 = 554 en pantalla de 1280; la captura sale a 702 de ancho: escala ~0,975)
const sc = await ev(`(() => { const s = window.__game.scene.getScene('Eventos'); return s.scale.width + 'x' + s.scale.height; })()`);
console.log('tamaño', sc);
await ev(`(() => { const s = window.__game.scene.getScene('Eventos'); s.scene.start('Matchmaking', { eventos: 'lava', from: 'Eventos' }); return 1; })()`);
await sleep(9000);
await shot('2-inicio');
console.log(await ev(`(() => { const m = window.__game.scene.getScene('Match'); return m && m.sys.isActive() ? 'match ev=' + !!m.ev + ' tb=' + JSON.stringify(m.score.tiebreak) + ' amb=' + m.ambienteKey : 'sin match'; })()`));
await ev(`(() => { const m = window.__game.scene.getScene('Match'); m.autoPlay = true; return 1; })()`);
for (let i = 0; i < 6; i++) {
  await sleep(3500);
  await shot('3-juego-' + i);
  console.log(i, await ev(`(() => { const m = window.__game.scene.getScene('Match'); const f = m.ev.field; return m.phase + ' live=' + Math.round(f.liveMs) + ' hz=' + f.hazards.map(h => h.kind[0] + h.side + h.phase[0]).join(',') + ' score=' + m.score.points.join('-') + ' retos=' + [...m.ev.done].join(',') + ' lava=' + m.ev.stats.lavaSteps; })()`));
}
// panel de retos
await ev(`(() => { const m = window.__game.scene.getScene('Match'); m.evHud.toggle(); return 1; })()`);
await sleep(400);
await shot('4-panel');
await ev(`(() => { const m = window.__game.scene.getScene('Match'); m.evHud.toggle(); m.endMatch(true); return 1; })()`);
await sleep(4500);
await shot('5-resumen');
console.log(logs.slice(0, 12).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
