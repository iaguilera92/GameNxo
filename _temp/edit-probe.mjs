import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/_temp/heli-shots.mjs';
let s = fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n');
const a = "    const img = await send('Page.captureScreenshot', { format: 'png' });\n    writeFileSync(`${OUT}/${SKIN}-${String(ti)";
if (s.split(a).length !== 2) throw new Error('no match');
s = s.replace(a, `    if (process.env.PROBE) console.log(await ev("(() => { const m = window.__game.scene.getScene('Match'); const b = m.bot.ch; const out = []; const walk = (list) => { for (const o of list) { if (o.list) walk(o.list); if (!o.visible || o.alpha < 0.05) continue; const d = Math.hypot((o.x ?? 0) - b.x, (o.y ?? 0) - b.y); if (d < 200 && o !== b) out.push(o.type + ':' + (o.texture?.key ?? '') + ':' + Math.round(o.x) + ',' + Math.round(o.y) + ' d' + Math.round(o.depth) + ' bm' + o.blendMode); } }; walk(m.children.list); return 'rival ' + Math.round(b.x) + ',' + Math.round(b.y) + ' | ' + out.slice(0, 30).join(' ; '); })()"));\n` + a);
fs.writeFileSync(F, s);
console.log('ok');
