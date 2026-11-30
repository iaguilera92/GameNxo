// ULTI LEGENDARIA HELICÓPTERO en el navegador: NXO de espaldas contra el bot, capturas en momentos del guion.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/heli-shots';
mkdirSync(OUT, { recursive: true });
const SKIN = process.argv[2] ?? 'nxo';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ud = mkdtempSync(join(tmpdir(), 'heli-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} if (!page) await sleep(200); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 500));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push('error ' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:4180/' });
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(2000);
await ev("localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('gamenxo.onlineMode','0'); location.reload(); 1");
for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
await sleep(3000);
console.log('equipar:', await ev(`import('/src/domain/playerStore.ts').then(m => { const s = m.getPlayer(); s.equipped.skin = '${SKIN}'; s.equipped.inferno = '${process.env.PW ?? 'helicopter'}'; return s.equipped.skin + '/' + s.equipped.inferno; })`));
await ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Match', { botName: 'Bot', rivalLevel: 2 }); return 1; })()`);
await sleep(9000);
// a peloteo con AUTO; cuando la pelota venga del bot, la ULTI
let fired = false;
for (let k = 0; k < 120 && !fired; k++) {
  const st = await ev("(() => { const m = window.__game.scene.getScene('Match'); if (!m.autoPlay) { m.autoPlay = true; m.autoServeT = 0; } return m.phase + '/' + m.lastHitter + '/' + Math.round(m.ball.s.x); })()");
  const [ph, lh, bx] = st.split('/');
  if (ph === 'rally' && lh === 'bot' && Number(bx) > 700) {
    console.log('ULTI:', await ev("(() => { const m = window.__game.scene.getScene('Match'); m.autoPlay = false; m.startInferno({ x: m.player.x, y: m.player.y }); return m.legend ? m.legend.power : 'sin legend'; })()"));
    fired = true;
  }
  await sleep(250);
}
const endMs = await ev("window.__game.scene.getScene('Match').legend?.plan.endMs ?? 0"); console.log('endMs', endMs);
const targets = (process.env.TG ? process.env.TG.split(',').map(Number) : [2400, 2525, 2650, endMs - 700, endMs - 450, endMs - 200, endMs - 40]);
let ti = 0;
for (let k = 0; k < 400 && ti < targets.length; k++) {
  const t = await ev("(() => { const m = window.__game.scene.getScene('Match'); return m.legend ? (m.legend.stage === 'rally' ? m.legend.t : -1) : -2; })()");
  if (t === -2 && ti > 0) break;
  if (t >= targets[ti]) {
    await ev("window.__game.scene.getScene('Match').scene.pause(); 1");
    await sleep(120);
    const info = await ev("(() => { const m = window.__game.scene.getScene('Match'); const p = m.player; return JSON.stringify({ t: Math.round(m.legend?.t ?? -1), lift: Math.round(p.lift ?? 0), spin: +(p.spin ?? 0).toFixed(2), custom: m.legend?.helicopterCustom, anim: p.ch.debugInfo() }); })()");
    if (process.env.PROBE) console.log(await ev("(() => { const m = window.__game.scene.getScene('Match'); const b = m.bot.ch; const out = []; const walk = (list) => { for (const o of list) { if (o.list) walk(o.list); if (!o.visible || o.alpha < 0.05) continue; const d = Math.hypot((o.x ?? 0) - b.x, (o.y ?? 0) - b.y); if (d < 200 && o !== b) out.push(o.type + ':' + (o.texture?.key ?? '') + ':' + Math.round(o.x) + ',' + Math.round(o.y) + ' d' + Math.round(o.depth) + ' bm' + o.blendMode); } }; walk(m.children.list); return 'rival ' + Math.round(b.x) + ',' + Math.round(b.y) + ' | ' + out.slice(0, 30).join(' ; '); })()"));
    const img = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${OUT}/${SKIN}-${String(ti).padStart(2, '0')}.png`, Buffer.from(img.result.data, 'base64'));
    console.log(ti, info);
    await ev("window.__game.scene.getScene('Match').scene.resume(); 1");
    ti++;
  }
  await sleep(40);
}
for (const [i, w] of [[0, 30], [1, 220], [2, 600]]) {
  await sleep(w);
  const img = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${SKIN}-zz-${i}.png`, Buffer.from(img.result.data, 'base64'));
  console.log('zz', i, await ev("(() => { const m = window.__game.scene.getScene('Match'); return JSON.stringify({ botStun: +m.bot.stun.toFixed(2), legend: !!m.legend }); })()"));
}
console.log('después:', await ev("(() => { const m = window.__game.scene.getScene('Match'); return JSON.stringify({ phase: m.phase, botStun: m.bot.stun, legend: !!m.legend }); })()"));
console.log(logs.slice(0, 20).join('\n') || 'sin errores');
ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });




