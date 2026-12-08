// Prueba de la mascota (dev): menú, personalizar y partido. Uso: node --experimental-websocket pet-test.mjs http://localhost:5173/
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const url = process.argv[2] || 'http://localhost:5173/';
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'pet-'));
const port = 21000 + Math.floor(Math.random() * 20000);
const proc = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=540,960', '--mute-audio', '--no-first-run', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; const pend = new Map(); let id = 0;
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(d.error.message)) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const shot = async (f) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(f, Buffer.from(r.data, 'base64')); };
const logs = [];
try {
  let tabs;
  for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {} await sleep(200); }
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ')); if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url });
  await sleep(1500);
  await ev(`localStorage.setItem('gamenxo.devMode','1'); true`);
  await send('Page.reload'); 
  const waitMenu = async () => { for (let i = 0; i < 80; i++) { await sleep(500); const ok = await ev(`!!(window.__game && window.__game.scene.isActive('Menu'))`).catch(() => false); if (ok) { await sleep(2500); return true; } } return false; };
  console.log('menu 1', await waitMenu());
  const raw = await ev(`localStorage.getItem('gamenxo.player.dev')`);
  console.log('dev profile existe', !!raw, raw ? JSON.parse(raw).equipped : null);
  if (raw) { const s = JSON.parse(raw); s.equipped.mascota = 'perro'; await ev(`localStorage.setItem('gamenxo.player.dev', ${JSON.stringify(JSON.stringify(s))}); true`); }
  await send('Page.reload');
  console.log('menu 2', await waitMenu());
  console.log('menu:', JSON.stringify(await ev(`(() => { const g = window.__game; const m = g.scene.getScene('Menu'); const imgs = m.children.list.filter((o) => o.texture && o.texture.key.startsWith('mascota-perro')).map((o) => ({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.displayWidth), h: Math.round(o.displayHeight), vis: o.visible, depth: o.depth, alpha: o.alpha })); return { tex: g.textures.exists('mascota-perro-perfil'), imgs, stored: JSON.parse(localStorage.getItem('gamenxo.player.dev')).equipped.mascota }; })()`)));
  await shot(join(process.cwd(), 'pet-menu.png'));
  await ev(`(() => { const g = window.__game; g.scene.stop('Menu'); g.scene.start('Customize'); return true; })()`);
  await sleep(4000);
  console.log('personalizar:', JSON.stringify(await ev(`(() => { const g = window.__game; const k = g.scene.getScenes(true).map((s) => s.sys.settings.key); const c = g.scene.getScenes(true)[0]; const imgs = c.children.list.filter((o) => o.texture && o.texture.key.startsWith('mascota-perro')).map((o) => ({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.displayWidth), h: Math.round(o.displayHeight), vis: o.visible, depth: o.depth })); return { scenes: k, imgs }; })()`)));
  await shot(join(process.cwd(), 'pet-custom.png'));
  await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.sys.settings.key); g.scene.start('Match', { botName: 'Prueba' }); return true; })()`);
  for (let i = 0; i < 60; i++) { await sleep(500); const ok = await ev(`(() => { const s = window.__game.scene.getScene('Match'); return !!(s && s.sys.isActive() && s.phase && !s.entering); })()`).catch(() => false); if (ok) break; }
  await ev(`(() => { const s = window.__game.scene.getScene('Match'); s.autoPlay = true; return true; })()`);
  await sleep(4000);
  console.log('partido:', JSON.stringify(await ev(`(() => { const g = window.__game; const s = g.scene.getScene('Match'); const p = s.petFollower; return { tex: ['mascota-perro-corriendo','mascota-perro-quieto','mascota-perro-patitas'].map((k) => g.textures.exists(k)), pet: p ? { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.displayWidth), h: Math.round(p.displayHeight), vis: p.visible, depth: p.depth, anim: p.anims.currentAnim && p.anims.currentAnim.key } : null }; })()`)));
  await shot(join(process.cwd(), 'pet-match.png'));
  console.log('errores:', logs.slice(0, 10));
} catch (e) { console.log('ERROR', e.message, logs.slice(0, 10)); } finally { try { ws?.close(); } catch {} proc.kill(); }
