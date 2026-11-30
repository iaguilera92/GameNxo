import fs from 'node:fs';
const lines = process.argv.slice(2).flatMap((f) => { const b = fs.readFileSync(f); return (b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8')).split(/\r?\n/); }).filter((l) => l.startsWith('[hit] #'));
const re = /\[hit\] #(\d+) (\S+) (\S+) \(([^)]*)\) dist=(-?[\d.]+)px dz=(-?[\d.]+) impacto=(-?\d+)ms(?: cuadro=(.*?))? fx=(-?\d+)ms err=(-?\d+)ms salto=([\d.]+) \(paso ([\d.]+)\) lado=(\S+) alcance=([\d.]+)/;
const g = new Map();
for (const l of lines) {
  const m = l.match(re);
  if (!m) continue;
  const [, , who, anim, why, dist, dz, imp, cuadro, fx, err, jump, , lado, reach] = m;
  const clip = anim.replace(/^(mai|nxo|nxof|maif|mat|matf|jun|zac|isa|flo|net)[-a-z0-9]*?-(hit|v2|front-v2|inf|special|extra)?-?/, '');
  const key = `${who} | ${anim} | ${why.replace(/snap\d+/, 'snap')}`;
  const r = { late: /contacto/.test(cuadro ?? ''), dist: +dist, dz: +dz, imp: +imp, fx: +fx, err: +err, jump: +jump, lado, reach: +reach };
  g.set(key, [...(g.get(key) ?? []), r]);
}
const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(0) : '-');
const max = (xs) => (xs.length ? Math.max(...xs).toFixed(0) : '-');
console.log('golpe | n | dist media/max px | dz medio | impacto ms | err fx ms | salto medio/max | lado mal | alcance medio');
for (const [k, rs] of [...g].sort()) {
  const m = rs.filter((r) => r.dist >= 0);
  console.log(`${k} | ${rs.length} | ${avg(m.map((r) => r.dist))}/${max(m.map((r) => r.dist))} | ${avg(m.map((r) => r.dz))} | ${avg(m.map((r) => r.imp))} (min ${m.length ? Math.min(...m.map((r) => r.imp)) : '-'}) | ${avg(m.map((r) => r.err))} | ${avg(rs.map((r) => r.jump))}/${max(rs.map((r) => r.jump))} | ${rs.filter((r) => r.lado !== 'ok').length} | ${avg(rs.map((r) => r.reach))} | sin impacto ${rs.length - m.length} | cuadro tarde ${rs.filter((r) => r.late).length}`);
}


