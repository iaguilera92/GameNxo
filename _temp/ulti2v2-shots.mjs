// ULTI en el 2v2 contra bots: capturas durante el desplazamiento con sombras (clones).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/ulti2v2-shots';
mkdirSync(OUT, { recursive: true });
const MODE = process.argv[2] ?? '2v2';
const PW = process.argv[3] ?? 'ice';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'u2-'));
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
// poder de la ULTI en el perfil guardado (todas las claves de perfil) y recarga
await ev(`(() => { localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object' && 'coins' in v && 'owned' in v && v.equipped) { v.equipped.inferno = '${PW}'; if (!v.owned.includes('inferno:${PW}')) v.owned.push('inferno:${PW}'); localStorage.setItem(k, JSON.stringify(v)); } } catch {} } location.reload(); return 1; })()`);
for (let k = 0; k < 60; k++) { await sleep(1000); if (await ev('!!window.__game')) break; }
await sleep(4000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Match', ${MODE === '2v2' ? "{ botName: 'Bot', rivalLevel: 3, mode: '2v2', allyName: 'Aliado', rival2Name: 'Rival2' }" : "{ botName: 'Bot', rivalLevel: 3 }"}); return 1; })()`);
await sleep(9000);
let fired = false;
for (let k = 0; k < 160 && !fired; k++) {
  const st = await ev("(() => { const m = window.__game.scene.getScene('Match'); if (!m.autoPlay) { m.autoPlay = true; m.autoServeT = 0; } const s = m.ball.s; return m.phase + '/' + m.lastHitter + '/' + Math.round(s.x) + '/' + Math.round(s.vx); })()");
  const [ph, lh, bx, vx] = st.split('/');
  if (ph === 'rally' && lh === 'bot' && Number(vx) < 0 && Number(bx) < 470) {
    console.log('ULTI:', await ev("(() => { const m = window.__game.scene.getScene('Match'); m.autoPlay = false; const p = m.player; window.__gh = []; let left = 3; window.__tl = []; const t0 = performance.now(); m.events.on('postupdate', () => { if (window.__tl.length < 400) window.__tl.push(Math.round(performance.now() - t0) + ':' + (m.cine.active ? 'C' : '-') + (m.ghosts.active ? 'A' : '-') + m.ghosts.count + ':' + m.phase); const n = m.ghosts.count; if (n >= 2 && left > 0) { left--; window.__gh.push(m.ghosts.imgs.filter(o => o.visible).map(o => o.texture.key + '#' + o.frame.name + ' fx' + (o.preFX ? o.preFX.list.length : '-') + ' cams' + o.cameraFilter).join(' | ')); m.game.loop.sleep(); window.__slept = true; } }); const orig = m.infernoDashStep; m.infernoDashStep = function (e, a, f, to, sp, st) { return orig.call(this, e, a, f, to, sp, st, 'ice'); }; m.startInferno({ x: p.x + 160, y: p.y + (p.y > 700 ? -130 : 130) }); const o = m.ghosts.imgs[0]; return 'ok ' + m.cine.active + ' tint ' + o.tintTopLeft.toString(16) + ' fx ' + (o.preFX ? o.preFX.list.length : '-') + ' skin ' + m.skinOf(p); })()"));
    fired = true;
  }
  await sleep(200);
}
for (let i = 0; i < 3; i++) { for (let k = 0; k < 100; k++) { if (await ev('!!window.__slept')) break; await sleep(30); } await sleep(150); await shot(MODE + '-' + PW + '-g' + i); console.log(i, await ev('JSON.stringify(window.__gh)')); await ev('window.__slept = false; window.__game.loop.wake(); 1'); }
console.log((await ev('JSON.stringify(window.__tl)')).slice(0, 3000));
console.log(logs.slice(0, 10).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
