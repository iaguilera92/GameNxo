// Duelo entre amigos de punta a punta: 2 Chrome (perfiles distintos) contra el servidor LOCAL (localhost:3001) y vite (4180).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const SRV = 'http://localhost:3001';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MODE = process.argv[2] ?? 'duel'; // duel | gift

async function browser(tag) {
  const ud = mkdtempSync(join(tmpdir(), 'duel-' + tag + '-'));
  const port = 20000 + Math.floor(Math.random() * 30000);
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${ud}`, '--window-size=720,1280', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
    if (!page) await sleep(200);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pend = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') console.log(`[${tag}] EXC`, (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 300));
    if (d.method === 'Runtime.consoleAPICalled') {
      const t = d.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (/TOAST|error|duel|Duel/i.test(t) && !/hitDebug|\[hit/.test(t)) console.log(`[${tag}] ${d.params.type}: ${t.slice(0, 200)}`);
    }
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://localhost:4180/' });
  for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
  await sleep(2000);
  await ev(`localStorage.setItem('gamenxo.devMode','1'); localStorage.setItem('dev.serverUrl','${SRV}'); location.reload(); 1`);
  for (let k = 0; k < 60; k++) { if (await ev('!!window.__game')) break; await sleep(1000); }
  await sleep(3000);
  const click = async (gx, gy) => {
    const pos = JSON.parse(await ev(`(() => { const g = window.__game; const r = g.canvas.getBoundingClientRect(); return JSON.stringify({ x: r.left + ${gx} * r.width / g.scale.width, y: r.top + ${gy} * r.height / g.scale.height }); })()`));
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
  };
  const scenes = () => ev('window.__game.scene.getScenes(true).map(s => s.scene.key).join(",")');
  return { tag, ev, send, click, scenes, close: () => { ws.close(); spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } };
}

const toMenu = (b) => b.ev(`(() => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start('Menu'); return 1; })()`);
const devOf = (b) => b.ev(`import('/src/net/riskApi.ts').then(m => m.riskPlayerId())`);
const api = async (dev, path, body) => {
  const r = await fetch(`${SRV}/api/friends/${dev}${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
};

const A = await browser('A');
const B = await browser('B');
try {
  await toMenu(A);
  await toMenu(B);
  if (MODE === 'duelshop') { await sleep(3000); await B.ev(`(() => { const g = window.__game; g.scene.stop('Menu'); g.scene.start('Shop'); return 1; })()`); }
  if (MODE === 'away') { await sleep(3000); await B.ev(`(() => { const g = window.__game; g.scene.stop('Menu'); g.scene.start('Match', { botName: 'Bot', rivalLevel: 3 }); return 1; })()`); await sleep(15000); }
  await sleep(5000);
  console.log('escenas A:', await A.scenes(), '| B:', await B.scenes());
  const da = await devOf(A);
  const db = await devOf(B);
  const sa = (await api(da, '/sync', { name: 'Ana', level: 30, league: 'gold', skin: 'mai' })).snap;
  const sb = (await api(db, '/sync', { name: 'Beto', level: 30, league: 'gold', skin: 'nxo' })).snap;
  console.log('cÃ³digos', sa.code, sb.code);
  console.log('solicitud', JSON.stringify(await api(da, '/request', { code: sb.code })));
  const reqs = (await api(db, '/sync', { name: 'Beto', level: 30, league: 'gold', skin: 'nxo' })).snap.requests;
  console.log('acepta', JSON.stringify(await api(db, '/answer', { from: reqs[0].id, accept: true })));
  const fa = (await api(da, '/sync', { name: 'Ana', level: 30, league: 'gold', skin: 'mai' })).snap.friends;
  const friendB = fa[0];
  console.log('amigo de A:', JSON.stringify(friendB));

  if (MODE === 'gift') {
    const before = await B.ev(`import('/src/ui/FriendsDialog.ts').then(m => m.friendsRepository().load().gifts.length)`);
    const t0 = Date.now();
    console.log('regalo', JSON.stringify(await api(da, '/gift', { friend: friendB.id })).slice(0, 120));
    for (let k = 0; k < 80; k++) {
      const n = await B.ev(`import('/src/ui/FriendsDialog.ts').then(m => m.friendsRepository().load().gifts.length)`);
      if (n > before) { console.log(`B ve el regalo a los ${Date.now() - t0} ms`); break; }
      if (k === 79) console.log('B NO vio el regalo en 80 s');
      await sleep(1000);
    }
  } else {
    // A reta a B desde el cÃ³digo del juego (lo mismo que el botÃ³n DUELO de AMIGOS)
    console.log('reto:', await A.ev(`Promise.all([import('/src/ui/DuelDialogs.ts'), import('/src/ui/FriendsDialog.ts')]).then(([d, f]) => { const sc = window.__game.scene.getScene('Menu'); d.challengeFriend(sc, f.friendsRepository(), ${JSON.stringify({ id: friendB.id, name: friendB.name })}, (t) => console.log('TOAST ' + t), () => console.log('TOAST cerrar amigos')); return 'ok'; })`));
    let accepted = false;
    for (let k = 0; k < 50; k++) {
      await sleep(1000);
      const sa2 = await A.scenes();
      const sb2 = await B.scenes();
      // Â¿B tiene el panel del reto? (texto "te reta")
      const inv = await B.ev(`window.__game.scene.getScenes(true).some(sc => sc.children.list.some(o => o.list && o.list.some(t => t.text && /te reta/.test(t.text))))`);
      const ta = await A.ev(`(() => { const sc = window.__game.scene.getScene('LanSearch'); if (!sc || !sc.sys.isActive()) return ''; return sc.children.list.filter(o => o.text).map(o => o.text).join(' | '); })()`);
      const tb = await B.ev(`(() => { const sc = window.__game.scene.getScene('LanSearch'); if (!sc || !sc.sys.isActive()) return ''; return sc.children.list.filter(o => o.text).map(o => o.text).join(' | '); })()`);
      console.log(`${k}s A[${sa2}] ${ta.slice(0, 80)} | B[${sb2}] inv=${inv} ${tb.slice(0, 80)}`);
      if (MODE === 'duelrestart' && k === 0) { await A.ev(`(() => { window.__game.scene.getScene('Menu').scene.restart(); return 1; })()`); console.log('A: menú reiniciado esperando'); }
      const panelA = await A.ev(`window.__game.scene.getScenes(true).some(sc => sc.children.list.some(o => o.list && o.list.some(t => t.text && /Esperando a/.test(t.text))))`);
      if (MODE === 'duelrestart') console.log('  panel de espera en A:', panelA);
      if (inv && !accepted && (MODE !== 'duelrestart' || k >= 4)) {
        accepted = true;
        const H = await B.ev('window.__game.scale.height');
        const W = await B.ev('window.__game.scale.width');
        await B.click(W / 2 - 125, H / 2 + 90); // ACEPTAR
        console.log('B toca ACEPTAR');
      }
      if (/Match/.test(sa2) && /Match/.test(sb2)) { console.log('LOS DOS EN EL PARTIDO'); await sleep(3000); break; }
    }
  }
} finally {
  A.close();
  B.close();
}


