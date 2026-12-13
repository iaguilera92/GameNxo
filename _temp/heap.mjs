import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const self = new Map();
const byFile = new Map();
let total = 0;
const walk = (n, stack) => {
  const cf = n.callFrame;
  const name = `${cf.functionName || '(anon)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
  const st = [...stack, name];
  if (n.selfSize) {
    total += n.selfSize;
    self.set(name, (self.get(name) ?? 0) + n.selfSize);
    // primer marco del juego (src/) en la pila, desde arriba
    const game = [...st].reverse().find((s) => /\.ts:/.test(s) && !/phaser/i.test(s)) ?? '(sin marco del juego)';
    byFile.set(game, (byFile.get(game) ?? 0) + n.selfSize);
  }
  for (const c of n.children ?? []) walk(c, st);
};
walk(p.head, []);
const mb = (b) => (b / 1048576).toFixed(2) + ' MB';
console.log('TOTAL muestreado', mb(total));
console.log('\n== por funcion (self) ==');
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(mb(v).padStart(10), k);
console.log('\n== por primer marco del juego que lo llama ==');
for (const [k, v] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(mb(v).padStart(10), k);
