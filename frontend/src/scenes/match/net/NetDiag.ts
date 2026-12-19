/**
 * TEMA: LOG de diagnóstico del partido en red, 1v1 ('flu', 'mv', 'snap', 'no-state', 'teleport', 'run-in-place', 'stuck') y 2v2 online
 *       ('flu2', 'mv2', 'snap2', 'no-state2', 'tp2', 'stuck2', 'jank2', 'frame-context2'). Va por game:log al servidor (LOG-PARTIDO.txt).
 *       Movido tal cual desde MatchScene.ts en el paso 2 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1).
 * NO HACE: decidir nada del juego, mover actores ni mandar estado: solo mira y escribe en el log.
 * ESTADO PROPIO (private): diagSnapAt, diagMvAt, diagPrev, diagTickAt, diagRunStill, diagRunLogged, diagNoStateLogged, diagStuck.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): diagStateAt, diagCause, fluSkip.
 * ESCRIBE COMPARTIDO: m.flu (reinicia el resumen de cada segundo), m.fluSkip, m.diagCause (lo limpia tras cada cuadro) y
 *      m.diagStateAt (en diagReset). Siguen en la escena porque también los escriben update, la red y el duelo (ver MAPA.md).
 * LEE: m.diag (lo crea netSetup), m.flu*, m.diagStateAt/diagCause/diagDef (los escriben la red y el saque), m.phase, m.player, m.bot,
 *      m.ball, m.netRemote, m.netInterp, m.netRtt, m.cine, m.score; en el 2v2 m.ally, m.rivalActors, m.net2Rem, m.net2host.
 * ETAPA del cuadro: update() llama diag2Frame (bloque 1) y diagTick / diag2Tick (en red). CICLO: diagReset() al empezar el partido en red.
 * CASOS: usuario — (solo partidos en red) · rival bot — (no corre) · rival online ✔ (1v1 y 2v2, los dos teléfonos).
 * En MatchScene quedan métodos de reenvío con el mismo nombre (diagReset, diagBotPos, diagActor, diagTick, diag2Who, diag2Score, diag2In, diag2Frame, diag2Tick): se borran en el paso 15.
 */
import { mirrorX, mirrorY } from '../../../net/mirror';
import type { MatchScene } from '../../MatchScene';
import type { MatchDiag } from '../../../net/matchDiag';
import type { Actor } from '../types';

export class NetDiag {
  constructor(private readonly m: MatchScene) {}
  private _diagStateAt = 0;
  get diagStateAt() { return this._diagStateAt; }
  setDiagStateAt(v: typeof this._diagStateAt) { this._diagStateAt = v; }
  private _diagCause = '';
  /** por qué se movió el rival de golpe en este fotograma (anchor, hit, warp…) */
  get diagCause() { return this._diagCause; }
  setDiagCause(v: typeof this._diagCause) { this._diagCause = v; }
  private _fluSkip = false;
  /** (log) el segundo de fluidez en curso tuvo una cinemática: no se registra */
  get fluSkip() { return this._fluSkip; }
  setFluSkip(v: typeof this._fluSkip) { this._fluSkip = v; }

  private diagSnapAt = 0;

  private diagMvAt = 0;

  private diagPrev = { x: 0, y: 0 };
  /** (18-12-2026) último cuadro en que corrió diagTick: tras una cinemática (no corre) el rival ya cambió de sitio y no es un salto */
  private diagTickAt = 0;

  private diagRunStill = 0;

  private diagRunLogged = false;

  private diagNoStateLogged = false;

  private diagStuck: Record<'player' | 'bot', { state: string; t: number; logged: boolean }> = {
    player: { state: '', t: 0, logged: false },
    bot: { state: '', t: 0, logged: false },
  };

  /** FLUIDEZ: acumula cada fotograma y escribe un resumen 'flu' por segundo (solo en juego: saque y peloteo). */
  private fluTick(now: number, d: MatchDiag) {
    const f = this.m.flu;
    if (f.lastFrame) {
      const ft = now - f.lastFrame;
      f.maxF = Math.max(f.maxF, ft);
      if (ft > 50) f.jank++;
      // CONGELÓN de verdad (las pausas a propósito ya no llegan aquí): se registra con la pantalla y lo que pasaba, para ver la causa
      if (ft > 400) d.log('freeze', { ms: Math.round(ft), hidden: typeof document !== 'undefined' && document.hidden, phase: this.m.phase, dash: !!this.m.userDef.dashRun || !!this.m.shot.dashHit, cine: this.m.samuraiCtl.flashCineActive || this.m.slowCtl.slowmoActive, infernoFlight: this.m.shot.infernoFlight });
    }
    f.lastFrame = now;
    f.frames++;
    // "hambre" solo cuenta si el rival se está moviendo (quieto manda su estado cada 250 ms: es normal)
    if (this.m.fluStarved && this.m.netRemote?.moving) f.starve++;
    const r = this.m.netRemote;
    const lag = r ? Math.hypot(r.x - this.m.bot.x, r.y - this.m.bot.y) : 0;
    f.lagSum += lag;
    f.lagMax = Math.max(f.lagMax, lag);
    f.bufSum += this.m.netInterp.size;
    if (!f.at) f.at = now + 1000;
    if (now < f.at) return;
    const playing = this.m.phase === 'rally' || this.m.phase === 'serve' || this.m.phase === 'toss';
    const skip = this.fluSkip; // segundo con cinemática: fps y cortes falsos
    this._fluSkip = false;
    if (playing && f.frames > 0 && !skip) {
      const secs = Math.max(0.2, (now - (f.at - 1000)) / 1000);
      d.log('flu', {
        fps: f.frames / secs,
        maxF: f.maxF,
        jank: f.jank || undefined,
        in: f.inN,
        gap: Math.round(f.gapMax),
        out: f.outN,
        starve: Math.round((f.starve / f.frames) * 100),
        lag: Math.round(f.lagSum / f.frames),
        lagMax: Math.round(f.lagMax),
        buf: Math.round((f.bufSum / f.frames) * 10) / 10,
        rtt: Math.round(this.m.netRtt),
        // (16-12-2026) retraso adaptativo del rival (net/interp.ts): el usado, el jitter medido y los estados atrasados descartados (total)
        dly: Math.round(this.m.netInterp.delayMs),
        jit: Math.round(this.m.netInterp.jitterMs),
        old: this.m.net?.staleStates || undefined,
        phase: this.m.phase,
      });
    }
    this.m.flu = { at: now + 1000, frames: 0, maxF: 0, jank: 0, lastFrame: now, inN: 0, gapMax: 0, lastIn: f.lastIn, outN: 0, starve: 0, lagSum: 0, lagMax: 0, bufSum: 0 };
  }

  diagReset() {
    this.m.flu = { at: 0, frames: 0, maxF: 0, jank: 0, lastFrame: 0, inN: 0, gapMax: 0, lastIn: 0, outN: 0, starve: 0, lagSum: 0, lagMax: 0, bufSum: 0 };
    this.diagSnapAt = 0;
    this._diagStateAt = performance.now();
    this.diagPrev = { x: this.m.bot?.x ?? 0, y: this.m.bot?.y ?? 0 };
    this.diagRunStill = 0;
    this.diagRunLogged = false;
    this.diagNoStateLogged = false;
    this._diagCause = '';
    this.diagStuck = { player: { state: '', t: 0, logged: false }, bot: { state: '', t: 0, logged: false } };
  }

  diagBotPos() {
    return `${Math.round(this.m.bot.x)},${Math.round(this.m.bot.y)}`;
  }

  /** Foto de un personaje para el log: posición, estado del sprite, clip y frame. */
  diagActor(a: Actor) {
    const d = a.ch.debugInfo();
    return `${Math.round(a.x)},${Math.round(a.y)} ${d ? `${d.state}/${d.anim}#${d.frame}${d.paused ? ' P' : ''}` : '-'}${a.stun > 0 ? ' stun' : ''}${a.vanished ? ' vanish' : ''}${a.lift ? ` lift${Math.round(a.lift)}` : ''}`;
  }

  /**
   * Cada fotograma en red: foto cada 1 s y detección de anomalías del rival (corre sin moverse, saltos de posición,
   * estados que no terminan, sin estados) y del jugador (estados que no terminan).
   */
  diagTick(dt: number) {
    const d = this.m.diag;
    if (!d) return;
    const now = performance.now();
    const bt = this.m.bot;
    const resumed = now - this.diagTickAt > 250;
    this.diagTickAt = now;
    this.fluTick(now, d);
    // MOVIMIENTO cada 100 ms (LOG-PARTIDO): dónde se dibuja cada uno, su animación y cuánto va el rival por detrás de su
    // último estado recibido (lag); con esto se ve de dónde sale cualquier salto
    if (now >= this.diagMvAt && (this.m.phase === 'rally' || this.m.phase === 'serve' || this.m.phase === 'toss')) {
      this.diagMvAt = now + 100;
      const r = this.m.netRemote;
      const ib = bt.ch.debugInfo();
      const ip = this.m.player.ch.debugInfo();
      const b = this.m.ball.s;
      d.log('mv', {
        me: `${Math.round(this.m.player.x)},${Math.round(this.m.player.y)}`,
        meA: ip ? `${ip.state}/${ip.anim}#${ip.frame}` : undefined,
        rv: `${Math.round(bt.x)},${Math.round(bt.y)}`,
        rvA: ib ? `${ib.state}/${ib.anim}#${ib.frame}${ib.paused ? 'P' : ''}` : undefined,
        rvNet: r ? `${Math.round(r.x)},${Math.round(r.y)}${r.moving ? ' mov' : ''}${r.charging ? ' carga' : ''}` : '-',
        lag: r ? Math.round(Math.hypot(r.x - bt.x, r.y - bt.y)) : undefined,
        age: Math.round(now - this.diagStateAt),
        ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)}`,
        lock: this.m.netBotLockUntil > now ? 1 : undefined,
      });
    }
    if (now >= this.diagSnapAt) {
      this.diagSnapAt = now + 1000;
      const b = this.m.ball.s;
      d.log('snap', {
        phase: this.m.phase,
        srv: this.m.server,
        me: this.diagActor(this.m.player),
        rival: this.diagActor(bt),
        ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)} v${Math.round(b.vx)},${Math.round(b.vy)},${Math.round(b.vz)}`,
        hitter: this.m.lastHitter ?? '-',
        rMoving: this.m.netRemote?.moving,
        stateAge: Math.round(now - this.diagStateAt),
        rtt: Math.round(this.m.netRtt),
        lock: this.m.netBotLockUntil > now,
        remate: this.m.netRemateOn,
        cine: this.m.cine.active,
      });
    }
    // sin estados del rival
    // 800 ms (antes 500): el latido del que está quieto va cada 250 ms y un paquete perdido (va sin garantía) ya dejaba 500 ms sin estados: 19 avisos falsos en 5 min
    if (now - this.diagStateAt > 800 && this.m.phase !== 'over') {
      if (!this.diagNoStateLogged) d.log('no-state', { age: Math.round(now - this.diagStateAt), phase: this.m.phase, rival: this.diagActor(bt) });
      this.diagNoStateLogged = true;
    } else this.diagNoStateLogged = false;
    // salto de posición del rival en un fotograma
    const moved = Math.hypot(bt.x - this.diagPrev.x, bt.y - this.diagPrev.y);
    // (18-12-2026) en la presentación no: el rival se coloca para su entrada caminando en el mismo cuadro en que se quita la pantalla VS (no se ve)
    // (18-12-2026) tampoco al volver de una cinemática: los 'teleport cause=anchor' de 200-290 px tras las ULTI LEGENDARIAS eran el
    // desplazamiento DURANTE la cinemática (el guion lo mueve con transición), medido desde antes de que empezara
    if (moved > 60 && this.m.phase !== 'intro' && !resumed) {
      // causa a propósito: defensivo del rival (hasta 4 s) o su cinemática; si no, la de siempre ('anchor' = golpe recibido)
      const def = this.m.diagDef && now - this.m.diagDef.at < 4000 ? `def-${this.m.diagDef.kind}` : '';
      const cause = def || (this.m.netRemotePowers.netRemoteCine || this.m.samuraiCtl.flashCineActive ? 'cine' : this.diagCause || '?');
      d.log('teleport', { dist: moved, from: `${Math.round(this.diagPrev.x)},${Math.round(this.diagPrev.y)}`, to: this.diagBotPos(), cause, phase: this.m.phase, rival: this.diagActor(bt) });
    }
    this.diagPrev = { x: bt.x, y: bt.y };
    this._diagCause = '';
    // corre sin moverse (clip de carrera y < ~6 u/s durante > 300 ms)
    const info = bt.ch.debugInfo();
    const running = !!info && /run|walk|dash/.test(info.anim);
    if (running && moved < 0.1 * Math.max(dt * 60, 1)) {
      this.diagRunStill += dt;
      if (this.diagRunStill > 0.3 && !this.diagRunLogged) {
        this.diagRunLogged = true;
        d.log('run-in-place', { still: this.diagRunStill * 1000, phase: this.m.phase, rival: this.diagActor(bt), rMoving: this.m.netRemote?.moving, stateAge: Math.round(now - this.diagStateAt), lock: this.m.netBotLockUntil > now });
      }
    } else {
      this.diagRunStill = 0;
      this.diagRunLogged = false;
    }
    // estados ocupados que no terminan (> 3 s)
    const busy = ['serve', 'remate', 'swing', 'dive', 'stun', 'emote', 'sprint', 'inferno', 'turn', 'land'];
    for (const [who, a] of [['player', this.m.player], ['bot', bt]] as const) {
      const st = a.ch.debugInfo()?.state ?? '';
      const k = this.diagStuck[who];
      if (st !== k.state) {
        k.state = st;
        k.t = 0;
        k.logged = false;
      } else if (busy.includes(st)) {
        k.t += dt;
        if (k.t > 3 && !k.logged) {
          k.logged = true;
          d.log('stuck', { who, state: st, secs: k.t, phase: this.m.phase, actor: this.diagActor(a) });
        }
      }
    }
    d.tick(now);
  }

  /** nombre corto de un actor del 2v2 para el log */
  diag2Who(a: Actor | null | undefined): string {
    if (!a) return '-';
    if (a === this.m.player) return 'me';
    if (a === this.m.ally) return 'mate';
    const i = this.m.rivalActors.indexOf(a);
    return i >= 0 ? `r${i + 1}` : '?';
  }

  diag2Score() {
    return `${this.m.score.points.join('-')} / ${this.m.score.games.join('-')}`;
  }
  /**
   * (19-12-2026) los 4 por PUESTO en las coordenadas del ANFITRIÓN (el equipo B ve la cancha espejada: aquí se deshace), para comparar los
   * 4 teléfonos línea a línea en el log: "S0:x,y S1:x,y S2:x,y S3:x,y"
   */
  diag2Pos(): string {
    const net = this.m.net;
    if (!net || !this.m.net2) return '';
    return [0, 1, 2, 3]
      .map((seat) => {
        const k = net.actorOfSeat(seat);
        const a = k < 0 ? this.m.player : k === 0 ? this.m.ally : this.m.rivalActors[k - 1];
        if (!a) return `S${seat}:-`;
        const x = net.teamB ? mirrorX(a.x) : a.x;
        const y = net.teamB ? mirrorY(a.y) : a.y;
        return `S${seat}:${Math.round(x)},${Math.round(y)}`;
      })
      .join(' ');
  }

  /** llegó un estado del actor remoto k (net2OnState) */
  diag2In(k: number) {
    if (!this.m.diag) return;
    const g = this.m.diag2;
    const now = performance.now();
    if (g.lastIn[k]) g.gapMax[k] = Math.max(g.gapMax[k], now - g.lastIn[k]);
    g.lastIn[k] = now;
    g.inN[k]++;
    g.noState[k] = false;
  }

  /** Tiempo real entre fotogramas, incluso cuando la cinemática pausa la simulación. */
  diag2Frame() {
    const d = this.m.diag!;
    const g = this.m.diag2;
    if (document.hidden) {
      g.lastFrame = 0;
      return;
    }
    const now = performance.now();
    const frameMs = g.lastFrame ? now - g.lastFrame : 0;
    g.lastFrame = now;
    const cinematic = this.m.cine.active || this.m.netRemotePowers.netRemoteCine || !!this.m.legendCtl.legend || !!this.m.duel;
    const wasCinematic = g.frameContext === 'cine-local' || g.frameContext === 'cine-remote';
    if (wasCinematic && !cinematic) g.resumeUntil = now + 1000;
    const context = cinematic ? (this.m.netRemotePowers.netRemoteCine ? 'cine-remote' : 'cine-local') : now < g.resumeUntil ? 'resume' : 'play';
    const previous = g.frameContext;
    g.frameContext = context;
    if (context !== previous && (cinematic || context === 'resume')) {
      d.log('frame-context2', { context, previous, phase: this.m.phase, utcMs: Date.now() });
    }
    if (frameMs > 50 && !this.m.paused && this.m.phase !== 'over') {
      const age = (k: number) => g.lastIn[k] ? now - g.lastIn[k] : undefined;
      d.log('jank2', {
        frameMs, context, previous, phase: this.m.phase, utcMs: Date.now(),
        rtt: this.m.netRtt, mateAge: age(0), bot1Age: this.m.net2host ? undefined : age(1), bot2Age: this.m.net2host ? undefined : age(2),
        tail: !cinematic && this.m.cine.busy, deferredHits: this.m.netRemotePowers.netDeferred.length,
        point: this.diag2Score(),
      });
    }
    if (!cinematic && !this.m.paused) {
      g.maxF = Math.max(g.maxF, frameMs);
      if (frameMs > 50) g.jank++;
    }
    d.tick(now);
  }

  /** cada fotograma en el 2v2 online (host e invitado) */
  diag2Tick(dt: number) {
    const d = this.m.diag;
    if (!d || !this.m.ally) return;
    const now = performance.now();
    const g = this.m.diag2;
    const playing = this.m.phase === 'rally' || this.m.phase === 'serve' || this.m.phase === 'toss';
    // actores que llegan por red en este teléfono: el compañero (si está conectado) y, en el invitado, los 2 bots
    const keys = this.m.net2host ? (this.m.allyRemote ? [0] : []) : [0, 1, 2];
    const all = this.m.everyone();

    g.frames++;
    for (const k of keys) {
      const a = this.m.net2Ctl.net2Actor(k);
      const r = this.m.net2Rem[k]?.last;
      if (!a || !r) continue;
      const lag = Math.hypot(r.x - a.x, r.y - a.y);
      g.lagSum[k] += lag;
      g.lagMax[k] = Math.max(g.lagMax[k], lag);
    }
    if (!g.fluAt) g.fluAt = now + 1000;
    if (now >= g.fluAt) {
      if (playing && !this.m.cine.active && g.frames > 0) {
        const secs = Math.max(0.2, (now - (g.fluAt - 1000)) / 1000);
        d.log('flu2', {
          fps: g.frames / secs,
          maxF: g.maxF,
          jank: g.jank || undefined,
          in: keys.map((k) => g.inN[k]).join('/') || '-',
          gap: keys.map((k) => Math.round(g.gapMax[k])).join('/') || '-',
          lag: keys.map((k) => Math.round(g.lagSum[k] / g.frames)).join('/') || '-',
          lagMax: keys.map((k) => Math.round(g.lagMax[k])).join('/') || '-',
          rtt: Math.round(this.m.netRtt),
          phase: this.m.phase,
        });
      }
      g.fluAt = now + 1000;
      g.frames = 0;
      g.maxF = 0;
      g.jank = 0;
      g.inN = [0, 0, 0];
      g.gapMax = [0, 0, 0];
      g.lagSum = [0, 0, 0];
      g.lagMax = [0, 0, 0];
    }

    // MOVIMIENTO de los 4 cada 200 ms
    const b = this.m.ball.s;
    if (playing && now >= g.mvAt) {
      g.mvAt = now + 200;
      const pos = (a: Actor | undefined) => {
        if (!a) return '-';
        const i = a.ch.debugInfo();
        return `${Math.round(a.x)},${Math.round(a.y)}${i ? ` ${i.state}/${i.anim}#${i.frame}${i.paused ? 'P' : ''}` : ''}`;
      };
      d.log('mv2', { me: pos(this.m.player), mate: pos(this.m.ally), r1: pos(this.m.rivalActors[0]), r2: pos(this.m.rivalActors[1]), ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)}`, hitter: this.m.lastHitter ?? '-' });
    }

    // FOTO cada 1 s
    if (now >= g.snapAt) {
      g.snapAt = now + 1000;
      d.log('snap2', {
        role: this.m.net?.role,
        phase: this.m.phase,
        srv: this.m.server,
        iServe: this.m.net2Ctl.net2IServe(),
        recv: this.diag2Who(this.m.serveReceiver),
        mateRemote: this.m.allyRemote,
        score: this.diag2Score(),
        ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)} v${Math.round(b.vx)},${Math.round(b.vy)},${Math.round(b.vz)}`,
        hitter: this.m.lastHitter ?? '-',
        cine: this.m.cine.active,
        remoteCine: !!this.m.netRemotePowers.netRemoteCine,
        legend: !!this.m.legendCtl.legend,
        rtt: Math.round(this.m.netRtt),
      });
    }

    // sin estados de un actor remoto
    for (const k of keys) {
      if (!g.lastIn[k]) g.lastIn[k] = now;
      if (playing && now - g.lastIn[k] > 800 && !g.noState[k]) {
        g.noState[k] = true;
        d.log('no-state2', { who: this.diag2Who(this.m.net2Ctl.net2Actor(k)), age: Math.round(now - g.lastIn[k]), phase: this.m.phase });
      }
    }

    // saltos de posición y estados ocupados que no terminan, de los 4
    const busy = ['serve', 'remate', 'swing', 'dive', 'stun', 'emote', 'sprint', 'inferno', 'turn', 'land'];
    for (const a of all) {
      const p = g.prev.get(a);
      if (p) {
        const moved = Math.hypot(a.x - p.x, a.y - p.y);
        if (moved > 60 && this.m.phase === 'rally') d.log('tp2', { who: this.diag2Who(a), dist: moved, from: `${Math.round(p.x)},${Math.round(p.y)}`, to: `${Math.round(a.x)},${Math.round(a.y)}`, phase: this.m.phase });
        p.x = a.x;
        p.y = a.y;
      } else g.prev.set(a, { x: a.x, y: a.y });
      const st = a.ch.debugInfo()?.state ?? '';
      let k = g.stuck.get(a);
      if (!k) g.stuck.set(a, (k = { state: st, t: 0, logged: false }));
      if (st !== k.state) {
        k.state = st;
        k.t = 0;
        k.logged = false;
      } else if (busy.includes(st)) {
        k.t += dt;
        if (k.t > 3 && !k.logged) {
          k.logged = true;
          d.log('stuck2', { who: this.diag2Who(a), state: st, secs: k.t, phase: this.m.phase, actor: this.diagActor(a) });
        }
      }
    }
    d.tick(now);
  }

}
