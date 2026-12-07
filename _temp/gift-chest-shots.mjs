import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/gift-chest-shots';
mkdirSync(OUT, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'gc-'));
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
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(3000);
// cofre cerrado (nivel por argumento)
const lvl = Number(process.argv[2] ?? 1);
console.log('cofre:', await ev(`(() => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object' && 'coins' in v && 'owned' in v) { v.chest = { level: ${lvl}, readyAt: Date.now() + 3 * 3600_000 + 17 * 60_000 }; localStorage.setItem(k, JSON.stringify(v)); out.push(k); } } catch {} } location.reload(); return out.join(','); })()`));
for (let k = 0; k < 60; k++) { await sleep(1000); if (await ev('!!window.__game')) break; }
await sleep(4000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.registry.remove('menu.chestArrival'); g.scene.start('Menu'); return 1; })()`);
await sleep(4000);
await shot('menu');
console.log('estado:', await ev(`Promise.all([import('/src/domain/playerStore.ts'), import('/src/domain/timeSource.ts'), import('/src/domain/chest.ts')]).then(([m, ts, ch]) => JSON.stringify({ chest: m.getPlayer().chest, now: ts.gameClock.now(), st: ch.chestStatus(m.getPlayer(), ts.gameClock.now()) }))`));
// tocar la card del cofre
const pos = await ev(`(() => { const m = window.__game.scene.getScene('Menu'); const c = m.children.list.find(o => o.type === 'Container' && o.width === 102 && o.height === 84 && o.depth === 50 && o.x > 500); if (!c) return 'no'; c.emit('pointerup'); return Math.round(c.x) + ',' + Math.round(c.y); })()`);
console.log('card cofre en', pos);
await sleep(700);
await shot('dialog');
await sleep(2200);
await shot('dialog-2');
// tienda: regalo ya reclamado
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Shop'); return 1; })()`);
await sleep(4000);
console.log('regalo:', await ev(`(() => { const sh = window.__game.scene.getScene('Shop'); const ok = sh.giftAvailable(); if (ok) sh.claimGift(); return ok; })()`));
await sleep(3500);
await ev(`(() => { const sh = window.__game.scene.getScene('Shop'); for (const o of [...sh.children.list]) if (o.depth >= 8000) o.destroy(); sh.build(); sh.setScroll(sh.maxScroll); return 1; })()`);
await sleep(1200);
await shot('shop-gift');
console.log(logs.slice(0, 10).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
