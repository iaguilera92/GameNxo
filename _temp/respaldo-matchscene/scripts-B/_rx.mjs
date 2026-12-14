import fs from 'node:fs';
const t = fs.readFileSync('src/scenes/MatchScene.ts', 'utf8').split('\n');
const re = /\b(g[4-9]c?|l[12]|sp)[A-Z]\w*|\bguide[A-Z]\w*/g;
const hits = new Map();
t.forEach((line, i) => {
  const code = line.replace(/\/\/.*$/, '').replace(/'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"/g, "''");
  if (/^\s*(\*|\/\*)/.test(line)) return;
  for (const m of code.matchAll(re)) { const k = m[0]; if (!hits.has(k)) hits.set(k, []); hits.get(k).push(i + 1); }
});
for (const [k, v] of [...hits].sort((a, b) => b[1].length - a[1].length)) console.log(k.padEnd(24), v.length, v.slice(0, 8).join(','));
