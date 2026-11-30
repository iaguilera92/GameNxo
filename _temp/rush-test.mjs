// DESCONCENTRACIÓN ×2: velocidad de los golpes antes y durante la cuenta, y qué pasa en 0 (partido contra el bot, AUTO).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'rush-'));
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
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(2000);
await ev("localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); location.reload(); 1");
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(3000);
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Match', { botName: 'Bot', rivalLevel: 8 }); return 1; })()`);
await sleep(9000);
// sondeo: cada golpe (cambia lastHitter) con su velocidad y la cuenta; puntos con su texto
await ev(`(() => { const m = window.__game.scene.getScene('Match'); window.__rush = []; let last = null, ph = null;
  m.events.on('update', () => { if (!m.autoPlay) { m.autoPlay = true; m.autoServeT = 0; }
    // acorta los peloteos: la cuenta empieza a los 3 s de peloteo
    if (m.phase === 'rally' && !m.serving && m.rallyRemaining === null && m.rallyElapsed < 37 && m.rallyElapsed > 3) m.rallyElapsed = 39.9;
    const s = m.ball.s; const lh = m.lastHitter;
    if (lh && lh !== last && m.phase === 'rally') window.__rush.push({ who: lh, v: Math.round(Math.hypot(s.vx, s.vy)), rem: m.rallyRemaining === null ? null : +m.rallyRemaining.toFixed(1), forced: m.rallyForcedShot ?? '', kind: m.ball.shotKind, z: Math.round(s.vz) });
    if (m.phase !== ph && m.phase === 'pointover') window.__rush.push({ point: m.score.points.join('-'), rem: m.rallyRemaining === null ? null : +m.rallyRemaining.toFixed(1), forced: m.rallyForcedShot ?? '' });
    last = m.phase === 'rally' ? lh : null; ph = m.phase; });
  return 1; })()`);
await sleep(Number(process.argv[2] ?? 90) * 1000);
const out = JSON.parse(await ev('JSON.stringify(window.__rush)'));
for (const r of out) console.log(JSON.stringify(r));
const hits = out.filter((r) => r.who);
const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : '-');
console.log('velocidad media sin cuenta:', avg(hits.filter((r) => r.rem === null).map((r) => r.v)), '| con cuenta (>0):', avg(hits.filter((r) => r.rem > 0).map((r) => r.v)), '| golpes en 0:', hits.filter((r) => r.rem === 0).length, 'forzados:', hits.filter((r) => r.forced).length);
console.log(logs.slice(0, 10).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
