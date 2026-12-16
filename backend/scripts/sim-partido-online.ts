// Simulador de partidos online 1v1 (diagnostico de fluidez). NO usa produccion: levanta el servidor en un puerto local.
//   npx tsx scripts/sim-partido-online.ts [--partidos 3] [--segundos 30] [--hz 20] [--rtt http://IP:3001]
// Cada "partido" son dos clientes Socket.IO reales con el trafico del juego: STATE a 20 Hz (el tel. real manda menos cuando
// esta quieto), un golpe cada 1,2 s alternado, y ping/pong por ACTION cada 2 s. Mide lo que aporta SOLO el servidor
// (latencia de reenvio, huecos entre estados, perdidas, retraso del bucle de eventos). La red del telefono y la
// interpolacion del cliente (net/interp.ts: delayMs 100, MAX_LAG 150, EXTRAP_MS 120) NO se miden aqui.
// --rtt: ademas mide la ida y vuelta HTTP desde este PC hasta el servidor real (solo GET /api/health, no crea salas).
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';

process.env.LOG_PARTIDO = '0'; // no escribir logs de prueba en backend/logs
process.env.LOG_PARTIDO_2V2 = '0';
process.env.SEARCH_TIMEOUT_MS = '20000';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf('--' + n);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const PARTIDOS = Number(arg('partidos', '3'));
const SEGUNDOS = Number(arg('segundos', '30'));
const RTT_URL = arg('rtt', '');
// (16-12-2026) --hz: estados por segundo (20 normal; 30 = el envio denso del cliente cerca de la pelota). Llevan StateMsg.n
const HZ = Number(arg('hz', '20'));

const { registerSocketHandlers } = await import('../src/socket/handlers/index.js');
const { EV } = await import('../src/socket/events/protocol.js');

const http = createServer();
registerSocketHandlers(new Server(http, { cors: { origin: true }, maxHttpBufferSize: 8192 }));
await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;

const sockets: Socket[] = [];
const client = async () => {
  const s = connect(url, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  await new Promise<void>((r) => s.once('connect', () => r()));
  return s;
};
const once = <T>(s: Socket, ev: string, ms = 8000) =>
  new Promise<T>((res, rej) => {
    const t = setTimeout(() => rej(new Error(`sin ${ev}`)), ms);
    s.once(ev, (d: T) => {
      clearTimeout(t);
      res(d);
    });
  });

const pct = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))] : NaN);
const f = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '-');

interface Side {
  name: string;
  s: Socket;
  stSent: number;
  stRecv: number;
  /** estados que llegaron atrasados o repetidos (StateMsg.n) */
  stOld: number;
  stLat: number[];
  gaps: number[];
  lastRecvAt: number;
  hitSent: Map<number, number>;
  hitLat: number[];
  hitsRecv: number;
  rtt: number[];
}
const mk = (name: string, s: Socket): Side => ({ name, s, stSent: 0, stRecv: 0, stOld: 0, stLat: [], gaps: [], lastRecvAt: 0, hitSent: new Map(), hitLat: [], hitsRecv: 0, rtt: [] });

async function emparejar(i: number): Promise<[Side, Side]> {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, { profile: { name: `A${i}`, level: 3, skin: 'nxo' }, lastAmbiente: null });
  await once(a, EV.SEARCHING);
  const ma = once(a, EV.MATCHED);
  const mb = once(b, EV.MATCHED);
  b.emit(EV.FIND, { profile: { name: `B${i}`, level: 3, skin: 'nxo' }, lastAmbiente: null });
  await Promise.all([ma, mb]);
  const sa = once(a, EV.START);
  const sb = once(b, EV.START);
  a.emit(EV.READY);
  b.emit(EV.READY);
  await Promise.all([sa, sb]);
  return [mk(`A${i}`, a), mk(`B${i}`, b)];
}

/** Cada lado envia sus mensajes y mide los que recibe del otro. */
function jugar(me: Side, other: Side, empieza: boolean, hasta: number) {
  let lastN = -1;
  me.s.on(EV.STATE, (d: { t: number; n?: number }) => {
    const now = performance.now();
    if (typeof d.n === 'number') {
      if (d.n <= lastN) me.stOld++;
      lastN = d.n;
    }
    me.stRecv++;
    me.stLat.push(now - d.t); // mismo reloj (mismo proceso): ida del emisor al receptor via servidor
    if (me.lastRecvAt) me.gaps.push(now - me.lastRecvAt);
    me.lastRecvAt = now;
  });
  me.s.on(EV.HIT, (d: { seq: number }) => {
    me.hitsRecv++;
    const t0 = other.hitSent.get(d.seq);
    if (t0 !== undefined) me.hitLat.push(performance.now() - t0);
  });
  me.s.on(EV.ACTION, (d: { kind: string; data?: { t: number } }) => {
    if (d.kind === 'ping') me.s.emit(EV.ACTION, { seq: 0, kind: 'pong', data: d.data });
    else if (d.kind === 'pong' && d.data) me.rtt.push(performance.now() - d.data.t);
  });
  let x = 100;
  let dir = 1;
  const timers: NodeJS.Timeout[] = [];
  timers.push(
    setInterval(() => {
      if (performance.now() > hasta) return;
      x += dir * 6;
      if (x > 400 || x < 100) dir = -dir;
      me.s.emit(EV.STATE, { t: performance.now(), x, y: 50, moving: true, dirX: dir, facing: 0, charging: false, stunned: false, pt: 0, n: me.stSent % 65536 });
      me.stSent++;
    }, 1000 / HZ),
  );
  let seq = 0;
  timers.push(
    setInterval(() => {
      if (performance.now() > hasta) return;
      seq++;
      me.hitSent.set(seq, performance.now());
      me.s.emit(EV.HIT, { seq, kind: 'hit', ball: { x: 1, y: 2, z: 3, vx: 4, vy: 5, vz: 6 }, x: 10, y: 20, shotKind: 'normal', power: false, inferno: false, charged: false, overhead: false, volley: false });
    }, 1200),
  );
  setTimeout(() => timers.push(setInterval(() => me.s.emit(EV.ACTION, { seq: 0, kind: 'ping', data: { t: performance.now() } }), 2000)), empieza ? 0 : 500);
  return () => timers.forEach(clearInterval);
}

console.log(`Simulando ${PARTIDOS} partidos 1v1 de ${SEGUNDOS} s (servidor local ${url})...`);
const pares: [Side, Side][] = [];
for (let i = 1; i <= PARTIDOS; i++) pares.push(await emparejar(i));

const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();
const hasta = performance.now() + SEGUNDOS * 1000;
const stops = pares.flatMap(([a, b]) => [jugar(a, b, true, hasta), jugar(b, a, false, hasta)]);
await new Promise((r) => setTimeout(r, SEGUNDOS * 1000 + 1500));
stops.forEach((s) => s());
lag.disable();

console.log('\nPARTIDO  lado  estados(env/rec/perd)  lat ms p50/p95/p99/max   huecos ms p95/max  >100ms  golpe lat p95  ping/pong p95');
let totSent = 0;
let totRecv = 0;
for (const [a, b] of pares) {
  for (const [me, other] of [[a, b], [b, a]] as [Side, Side][]) {
    const perd = other.stSent - me.stRecv;
    totSent += other.stSent;
    totRecv += me.stRecv;
    console.log(
      `${me.name.padEnd(8)} rec   ${String(other.stSent).padStart(4)}/${String(me.stRecv).padStart(4)}/${String(perd).padStart(3)}            ` +
        `${f(pct(me.stLat, 50))}/${f(pct(me.stLat, 95))}/${f(pct(me.stLat, 99))}/${f(Math.max(...me.stLat))}`.padEnd(26) +
        `${f(pct(me.gaps, 95))}/${f(Math.max(...me.gaps))}`.padEnd(19) +
        `${String(me.gaps.filter((g) => g > 100).length).padEnd(8)}${f(pct(me.hitLat, 95)).padEnd(15)}${f(pct(me.rtt, 95))}`,
    );
  }
}
console.log(`\nEstados atrasados (n menor o igual): ${pares.flat().reduce((a, x) => a + x.stOld, 0)}`);
console.log(`\nPerdida de estados total: ${totSent - totRecv} de ${totSent} (${(((totSent - totRecv) / totSent) * 100).toFixed(2)} %)`);
console.log(`Retraso del bucle de eventos del servidor (ms): p50 ${f(lag.percentile(50) / 1e6)} · p99 ${f(lag.percentile(99) / 1e6)} · max ${f(lag.max / 1e6)}`);

sockets.forEach((s) => s.close());
http.close();

if (RTT_URL) {
  console.log(`\nIda y vuelta HTTP a ${RTT_URL}/api/health (20 pedidos, conexion reutilizada):`);
  const t: number[] = [];
  for (let i = 0; i < 21; i++) {
    const t0 = performance.now();
    try {
      await fetch(`${RTT_URL}/api/health`, { signal: AbortSignal.timeout(5000) });
      if (i > 0) t.push(performance.now() - t0); // el primero abre la conexion
    } catch {
      console.log('  fallo de red');
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (t.length) console.log(`  ms min ${f(Math.min(...t))} · p50 ${f(pct(t, 50))} · p95 ${f(pct(t, 95))} · max ${f(Math.max(...t))}`);
}
process.exit(0);
