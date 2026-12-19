/**
 * Sesión de un partido en red (1v1). La crea el matchmaking al emparejar y la recibe MatchScene.
 * Envía / recibe los mensajes del partido (protocol.ts) y los traduce a coordenadas locales (espejo).
 * El motor NO sabe nada de Socket.IO: solo llama a estos métodos y recibe callbacks.
 *
 * Ciclo de vida: desde el EMPAREJAMIENTO (constructor) se escuchan inicio, fin, abandono y desconexión, aunque
 * todavía se esté viendo la pantalla VS. Si algo llega antes de que la escena del partido se conecte (attach),
 * queda guardado y se le entrega al conectarse: no se pierde ningún aviso entre escenas.
 */
import { EV, type ActionMsg, type GameMode, type HitMsg, type MateAwayMsg, type MateWaitMsg, type OverMsg, type OpponentLeftMsg, type PlayerProfile, type PointMsg, type ResumedMsg, type Role, type ScoreMsg, type SeatFrom, type StartMsg, type StateMsg } from './protocol';
import { connect, type NetTransport } from './NetClient';

/** RECONEXIÓN: tiempo máximo intentando volver al partido (el servidor guarda el sitio RECONNECT_GRACE_MS = 15 s) */
const RECONNECT_MS = 14000;
/** StateMsg.n: el contador da la vuelta aquí (el servidor recorta los números a ±100 000) */
const STATE_SEQ_MOD = 65536;
/** un estado hasta este número de posiciones más viejo que el último es un atrasado; más, un emisor que empezó de nuevo */
const STATE_SEQ_BACK = 64;
import { mirrorBall, mirrorX, mirrorY } from './mirror';

/** (19-12-2026) 2v2: datos de una acción del OTRO equipo en mis coordenadas (posiciones espejadas; lado y dirección, al revés) */
function mirrorActionData(d: ActionMsg['data']): ActionMsg['data'] {
  if (!d) return d;
  const o = { ...d };
  for (const k of ['x', 'tx', 'bx'] as const) if (typeof o[k] === 'number') o[k] = mirrorX(o[k] as number);
  for (const k of ['y', 'ty', 'by'] as const) if (typeof o[k] === 'number') o[k] = mirrorY(o[k] as number);
  for (const k of ['side', 'dirX'] as const) if (typeof o[k] === 'number') o[k] = -(o[k] as number);
  return o;
}

export interface MatchNetHandlers {
  onStart(): void;
  /** estado del rival YA en coordenadas locales */
  onState(s: StateMsg): void;
  /** golpe del rival con la pelota YA en coordenadas locales */
  onHit(h: HitMsg): void;
  onAction(a: ActionMsg): void;
  /** punto avisado por el juez: `forMe` = el punto es para el jugador local */
  onPoint(p: PointMsg, forMe: boolean): void;
  onScore(s: ScoreMsg): void;
  onOver(o: OverMsg, iWon: boolean): void;
  onOpponentLeft(o: OpponentLeftMsg): void;
  /** RECONEXIÓN (opcionales): este teléfono perdió la conexión y está intentando volver */
  onReconnecting?(): void;
  /** volvió al partido: marcador oficial (se rejuega el punto en curso) */
  onReconnected?(score: ScoreMsg): void;
  /** el rival se cortó y está reconectando (partido en pausa) / volvió */
  onOpponentAway?(): void;
  onOpponentBack?(score: ScoreMsg): void;
  /**
   * 2v2: un humano se cortó o se rindió (gone): un BOT juega por él / volvió y recupera su personaje. (19-12-2026) `k` = su actor en este
   * teléfono (0 = mi compañero, 1 y 2 = los rivales; ver actorOfSeat). Solo le llega al anfitrión.
   */
  onMateAway?(gone: boolean, late?: boolean, k?: number): void;
  /** (18-12-2026) 2v2: el otro humano aún no carga el partido (se espera `ms` y se empieza sin él) */
  onMateWait?(m: MateWaitMsg): void;
  onMateBack?(score: ScoreMsg, k?: number): void;
  /** (19-11-2026) 2v2: se fue el anfitrión y este teléfono pasa a ser el anfitrión (marcador oficial) */
  onPromoted?(score: ScoreMsg): void;
  /** se perdió la conexión con el servidor */
  onDisconnect(): void;
}

/** Eventos que terminan la sesión (se escuchan desde el emparejamiento). */
export type NetEnd = { kind: 'left'; msg: OpponentLeftMsg } | { kind: 'over'; msg: OverMsg } | { kind: 'disconnect' };

export class MatchNet {
  private hitSeq = 0;
  private pointSeq = 0;
  /** últimos números de secuencia recibidos del rival (descarta repetidos / atrasados) */
  /** (19-12-2026) 2v2: por emisor (puesto `sf`; -1 = sin puesto, el 1v1): con 4 humanos cada uno numera sus golpes desde 0 */
  private lastHitIn = new Map<number, number>();
  private lastPointIn = new Map<number, number>();
  /** (16-12-2026) número de secuencia de los estados (StateMsg.n), por actor (`a`): los que se mandan y el último recibido */
  private stateSeqOut = [0, 0, 0, 0];
  private stateSeqIn = [-1, -1, -1, -1];
  /** estados descartados por llegar atrasados o repetidos (diagnóstico) */
  staleStates = 0;
  private bound: [string, (d: never) => void][] = [];
  private early: [string, (d: never) => void][] = [];
  private handlers: MatchNetHandlers | null = null;
  private endListeners = new Set<(e: NetEnd) => void>();
  /** el servidor ya dio la salida (START) */
  started = false;
  /** (18-12-2026) 2v2: se empezó sin este teléfono (cargó tarde): marcador oficial con el que entra al punto en curso (takeLateScore) */
  private lateScore: ScoreMsg | null = null;
  takeLateScore(): ScoreMsg | null {
    const sc = this.lateScore;
    this.lateScore = null;
    return sc;
  }
  /** la sesión terminó (fin oficial, abandono o desconexión); null = sigue */
  ended: NetEnd | null = null;
  private endDelivered = false;

  /** conexión actual (cambia al reconectar) */
  get transport(): NetTransport {
    return this.tr;
  }
  /** reconectando ahora mismo */
  reconnecting = false;
  /** LOG de diagnóstico (lo pone MatchScene): cada golpe / aviso / punto enviado o recibido */
  trace: ((dir: 'send' | 'recv', type: string, kind: string, extra?: Record<string, number | string | boolean | undefined>) => void) | null = null;

  constructor(
    private tr: NetTransport,
    readonly roomId: string,
    /** (19-11-2026) cambia a 'host' si en el 2v2 se va el anfitrión (EV.PROMOTED) */
    public role: Role,
    readonly opponent: PlayerProfile,
    readonly gamesToWin: number,
    /** clave del emparejamiento para volver a la sala tras un corte (sin ella no se reconecta) */
    private readonly token?: string,
    /** (21-11-2026) '2v2': hasta 4 humanos (19-12-2026); opponent es el COMPAÑERO y nada se espeja entre compañeros */
    readonly mode: GameMode = '1v1',
    /** (19-12-2026) 2v2: mi PUESTO (0 = creó la sala, 1 = su compañero, 2 y 3 = rivales). Sin él, 0 (host) o 1 (guest) */
    seat?: number,
    /** (19-12-2026) 2v2: el perfil de cada puesto (null = bot que simula el anfitrión). Sin él, los rivales (2 y 3) son bots */
    seats?: (PlayerProfile | null)[],
  ) {
    this.seat = typeof seat === 'number' && seat >= 0 && seat <= 3 ? seat : role === 'host' ? 0 : 1;
    this.seats = [0, 1, 2, 3].map((i) => seats?.[i] ?? (i === this.seat ? null : i === (this.seat ^ 1) ? opponent : null));
    // escucha de ciclo de vida desde el emparejamiento (pantalla VS incluida)
    const on = <T>(ev: string, cb: (d: T) => void) => {
      const f = cb as (d: never) => void;
      this.transport.on(ev, f);
      this.early.push([ev, f]);
    };
    on<StartMsg>(EV.START, (m) => {
      if (this.started) return;
      this.started = true;
      // (18-12-2026) 2v2: el rol puede cambiar antes de la salida (el anfitrión no cargó) y quien llega tarde trae el marcador
      if (this.mode === '2v2' && (m?.role === 'host' || m?.role === 'guest')) this.role = m.role;
      if (typeof m?.hs === 'number') this._hostSeat = m.hs;
      if (m?.score) this.lateScore = this.myScore(m.score);
      this.handlers?.onStart();
    });
    on<OpponentLeftMsg>(EV.OPPONENT_LEFT, (m) => this.end({ kind: 'left', msg: m }));
    on<OverMsg>(EV.OVER, (m) => this.end({ kind: 'over', msg: m }));
    on('disconnect', () => this.onDrop());
    on(EV.OPPONENT_AWAY, () => this.handlers?.onOpponentAway?.());
    // (19-12-2026) quien llega ahora por ese actor es otro emisor (el anfitrión con su bot): su contador de estados empieza en otro número
    on<MateAwayMsg>(EV.MATE_AWAY, (m) => (this.stateSeqIn.fill(-1), this.handlers?.onMateAway?.(!!m?.gone, !!m?.late, this.actorOfSeat(m?.seat))));
    on<MateWaitMsg>(EV.MATE_WAIT, (m) => this.handlers?.onMateWait?.(m));
    // quien vuelve puede ser una app nueva (su contador de estados empieza de 0): se olvida el último recibido
    on<ScoreMsg & { seat?: number }>(EV.MATE_BACK, (s) => (this.stateSeqIn.fill(-1), this.handlers?.onMateBack?.(this.myScore(s), this.actorOfSeat(s?.seat))));
    on<ScoreMsg>(EV.OPPONENT_BACK, (s) => (this.stateSeqIn.fill(-1), this.handlers?.onOpponentBack?.(this.myScore(s))));
    on<ScoreMsg>(EV.PROMOTED, (s) => {
      // 2v2: el servidor ya me tiene como anfitrión (juez de los puntos): desde aquí simulo a los bots
      this.role = 'host';
      this.handlers?.onPromoted?.(this.myScore(s));
    });
  }

  /**
   * Se cortó la conexión: con clave se intenta volver; si no, fin por desconexión.
   * (14-12-2026, log online) también ANTES de la salida (pantalla VS y carga del partido): antes ahí se cancelaba la sala al instante.
   */
  private onDrop() {
    if (this.ended || this.reconnecting) return;
    if (!this.token) {
      this.end({ kind: 'disconnect' });
      return;
    }
    void this.reconnect();
  }

  /**
   * RECONEXIÓN: conecta de nuevo (varios intentos hasta RECONNECT_MS), pasa todas las escuchas a la conexión nueva y
   * pide volver a la sala con la clave. Bien = onReconnected(marcador); mal = fin por desconexión.
   */
  private async reconnect() {
    this.reconnecting = true;
    this.handlers?.onReconnecting?.();
    const deadline = performance.now() + RECONNECT_MS;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    while (!this.ended && performance.now() < deadline) {
      let next: NetTransport;
      try {
        next = await connect(Math.max(800, Math.min(3000, deadline - performance.now())));
      } catch {
        await wait(600);
        continue;
      }
      // las escuchas (ciclo de vida y partido) pasan a la conexión nueva
      for (const [ev, f] of [...this.early, ...this.bound]) {
        this.tr.off(ev, f);
        next.on(ev, f);
      }
      this.tr = next;
      const res = await new Promise<ResumedMsg | null>((resolve) => {
        const ok = (m: ResumedMsg) => done(m);
        const bad = () => done(null);
        const t = setTimeout(() => done(null), 3000);
        const done = (v: ResumedMsg | null) => {
          clearTimeout(t);
          next.off(EV.RESUMED, ok as (d: never) => void);
          next.off(EV.ERROR, bad as (d: never) => void);
          resolve(v);
        };
        next.on(EV.RESUMED, ok as (d: never) => void);
        next.on(EV.ERROR, bad as (d: never) => void);
        next.emit(EV.RESUME, { roomId: this.roomId, token: this.token });
      });
      if (this.ended) break;
      if (res) {
        this.reconnecting = false;
        if (this.started) {
          this.stateSeqIn.fill(-1);
        this.handlers?.onReconnected?.(this.myScore(res.score));
          return;
        }
        // volvió antes de la salida: se quita el aviso; si ya empezó mientras tanto, se da la salida aquí; si no, se repite READY
        // (si la escena del partido ya cargó: el READY anterior pudo perderse con la conexión vieja)
        this.stateSeqIn.fill(-1);
        this.handlers?.onReconnected?.(this.myScore(res.score));
        if (res.started) {
          this.started = true;
          this.handlers?.onStart();
        } else if (this.handlers) this.transport.emit(EV.READY);
        return;
      }
      break; // el servidor no lo aceptó (la sala terminó): no tiene sentido seguir
    }
    this.reconnecting = false;
    if (!this.ended) this.end({ kind: 'disconnect' });
  }

  private end(e: NetEnd) {
    // un abandono va seguido del fin oficial: se conserva el primer motivo (el más informativo)
    if (!this.ended) this.ended = e;
    this.endListeners.forEach((l) => l(e));
    this.deliverEnd(e);
  }

  /** Entrega el fin a la escena del partido (si ya está conectada). */
  private deliverEnd(e: NetEnd) {
    const h = this.handlers;
    if (!h) return;
    if (e.kind === 'left') h.onOpponentLeft(e.msg);
    else if (e.kind === 'over') h.onOver(this.teamB ? { ...e.msg, games: { host: e.msg.games.guest, guest: e.msg.games.host } } : e.msg, e.msg.winner === this.teamRole); // 2v2: el marcador va por EQUIPO
    else h.onDisconnect();
    this.endDelivered = true;
  }

  /** Suscripción al fin de sesión (p. ej. la pantalla VS). Devuelve la función para desuscribirse. */
  onEnd(l: (e: NetEnd) => void) {
    this.endListeners.add(l);
    return () => this.endListeners.delete(l);
  }

  /** Conecta los callbacks de la escena (y avisa al servidor de que ya cargó: READY). */
  attach(h: MatchNetHandlers) {
    this.detach();
    this.handlers = h;
    const on = <T>(ev: string, cb: (d: T) => void) => {
      const f = cb as (d: never) => void;
      this.transport.on(ev, f);
      this.bound.push([ev, f]);
    };
    // 2v2: los compañeros ven la cancha con la misma orientación, así que entre ellos NADA se espeja; en 1v1 el rival está al otro lado y se
    // espeja todo. (19-12-2026) 2v2 con rivales humanos: se espeja lo que manda el OTRO equipo (mirrorFrom) y el actor se traduce (actorIn)
    on<StateMsg & SeatFrom>(EV.STATE, (raw) => {
      const k = this.actorIn(raw.sf, raw.a);
      if (k < 0) return; // es mi propio personaje (lo movía el anfitrión mientras yo no estaba)
      const s = this.mode === '2v2' ? { ...raw, a: k } : raw;
      if (!this.freshState(s)) return;
      h.onState(this.mirrorFrom(raw.sf) ? { ...s, x: mirrorX(s.x), y: mirrorY(s.y), dirX: -s.dirX, facing: -s.facing } : s);
    });
    on<HitMsg & SeatFrom>(EV.HIT, (raw) => {
      const k = this.actorIn(raw.sf, raw.a);
      if (k < 0) return;
      if (typeof raw.seq === 'number') {
        const from = raw.sf ?? -1;
        if (raw.seq <= (this.lastHitIn.get(from) ?? -1)) return; // repetido
        this.lastHitIn.set(from, raw.seq);
      }
      const m: HitMsg = this.mode === '2v2' ? { ...raw, ...(k > 0 ? { a: k } : { a: undefined }) } : raw;
      this.trace?.('recv', 'hit', m.kind, { seq: m.seq, shot: m.shotKind, power: m.power, inferno: m.inferno, special: m.special, lunge: m.lunge, impact: m.impact, combo: m.combo, defensive: m.defensive, a: m.a, sf: raw.sf });
      h.onHit(this.mirrorFrom(raw.sf) ? { ...m, x: mirrorX(m.x), y: mirrorY(m.y), ball: mirrorBall(m.ball) } : m);
    });
    on<ActionMsg & SeatFrom>(EV.ACTION, (raw) => {
      // (19-12-2026) 2v2 con 3-4 teléfonos: el 'ping' se contesta solo a quien lo mandó y el 'pong' de otro se descarta (mediría su reloj)
      if (this.mode === '2v2' && typeof raw.sf === 'number') {
        if (raw.kind === 'ping') return this.sendAction('pong', { t: Number(raw.data?.t) || 0, to: raw.sf });
        if (raw.kind === 'pong' && typeof raw.data?.to === 'number' && raw.data.to !== this.seat) return;
      }
      let a: ActionMsg = raw;
      if (this.mode === '2v2') {
        const k = this.actorIn(raw.sf, typeof raw.data?.a === 'number' ? raw.data.a : 0);
        if (k < 0 && raw.kind !== 'like') return;
        const data = this.mirrorFrom(raw.sf) ? mirrorActionData(raw.data) : raw.data;
        a = { kind: raw.kind, data: { ...(data ?? {}), a: Math.max(0, k) } };
      }
      if (a.kind !== 'ping' && a.kind !== 'pong') this.trace?.('recv', 'action', a.kind, { sub: typeof a.data?.kind === 'string' ? a.data.kind : undefined, grade: typeof a.data?.grade === 'string' ? a.data.grade : undefined, a: typeof a.data?.a === 'number' ? a.data.a : undefined });
      h.onAction(a);
    });
    on<PointMsg & SeatFrom>(EV.POINT, (p) => {
      if (this.mode === '2v2' && typeof p.sf === 'number') this._hostSeat = p.sf; // el POINT lo manda siempre el anfitrión
      if (typeof p.seq === 'number') {
        const from = p.sf ?? -1;
        if (p.seq <= (this.lastPointIn.get(from) ?? -1)) return; // repetido
        this.lastPointIn.set(from, p.seq);
      }
      this.trace?.('recv', 'point', p.kind, { to: p.to, reason: p.reason });
      // 2v2: el juez es el anfitrión (equipo A): 'me' = el equipo A. (19-12-2026) para el equipo B, al revés (y su marcador también)
      const pm: PointMsg = this.teamB && p.games ? { ...p, games: [p.games[1], p.games[0]] } : p;
      h.onPoint(pm, this.mode !== '2v2' ? p.to === 'opponent' : (p.to === 'me') === !this.teamB);
    });
    on<ScoreMsg>(EV.SCORE, (s) => h.onScore(this.myScore(s)));
    if (!this.ended) this.transport.emit(EV.READY);
    // lo que llegó mientras se cambiaba de escena
    if (this.ended && !this.endDelivered) this.deliverEnd(this.ended);
    else if (this.started) h.onStart();
  }

  /** Desconecta la escena del partido (los avisos de ciclo de vida siguen activos hasta dispose). */
  detach() {
    for (const [ev, f] of this.bound) this.transport.off(ev, f);
    this.bound = [];
    this.handlers = null;
  }

  /** Fin de la sesión: quita todas las escuchas. */
  dispose() {
    this.detach();
    for (const [ev, f] of this.early) this.transport.off(ev, f);
    this.early = [];
    this.endListeners.clear();
  }

  /** 2v2: soy el host (simulo a los bots y juzgo todos los puntos) */
  get isHost2v2() {
    return this.mode === '2v2' && this.role === 'host';
  }

  /** El host saca el primer juego (y los pares); el invitado, los impares. (19-12-2026) 2v2: el equipo A (el del anfitrión) */
  get servesFirst() {
    // (19-12-2026, usuario) 2v2: empieza el equipo del 1.º del orden de saque (al azar por sala)
    return this.mode === '2v2' ? this.serveOrder[0] >= 2 === this.teamB : this.role === 'host';
  }
  /**
   * (19-12-2026, usuario: "que quede ordenado, aleatorio, uno y uno") 2v2: ORDEN DE SAQUE de los 4 puestos, uno de cada equipo alternando
   * (p. ej. 1 → 3 → 2 → 4 → 1…): el juego g lo saca serveOrder[g % 4]. Sale del id de la sala (FNV-1a), así que los 4 teléfonos llegan al
   * mismo orden sin enviarse nada (y sigue igual si uno se reconecta). Qué equipo empieza y quién de cada equipo va primero, al azar.
   */
  get serveOrder(): readonly number[] {
    if (this._serveOrder) return this._serveOrder;
    let h = 2166136261;
    for (const c of `${this.roomId}:saque2v2`) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519) >>> 0;
    h ^= h >>> 13;
    const a = h & 1; // quién del equipo A (puesto 0 o 1) saca primero
    const b = 2 + ((h >>> 1) & 1); // y del equipo B (puesto 2 o 3)
    const order = (h >>> 2) & 1 ? [b, a, b ^ 1, a ^ 1] : [a, b, a ^ 1, b ^ 1];
    this._serveOrder = order;
    return order;
  }
  private _serveOrder: number[] | null = null;

  // ---------------------------------------------------------------- (19-12-2026) 2v2 de hasta 4 humanos: PUESTOS
  /** mi puesto (0 = creó la sala, 1 = su compañero, 2 y 3 = rivales) */
  readonly seat: number;
  /** perfil de cada puesto (null = bot del anfitrión; mi propio puesto también null: soy yo) */
  readonly seats: (PlayerProfile | null)[];
  /** puesto del anfitrión (juez y simulador). 0 al emparejar; cambia si se hereda (START.hs, el `hs` de cada marcador y el `sf` del POINT) */
  private _hostSeat = 0;
  get hostSeat() {
    return this._hostSeat;
  }
  /** soy del equipo B (puestos 2 y 3): veo la cancha espejada respecto del anfitrión y el marcador oficial va al revés */
  get teamB() {
    return this.mode === '2v2' && this.seat >= 2;
  }
  /** mi equipo en el marcador oficial ('host' = equipo A, 'guest' = equipo B); en 1v1, mi rol */
  get teamRole(): Role {
    return this.mode === '2v2' ? (this.teamB ? 'guest' : 'host') : this.role;
  }
  /** los dos puestos del equipo contrario a `seat`, en orden (el 1.º = rivalActors[0]) */
  static rivalSeats(seat: number): [number, number] {
    return seat < 2 ? [2, 3] : [0, 1];
  }
  /** puesto absoluto del actor `a` según quien lo manda (`sf`): 0 = él, 1 y 2 = sus rivales, 3 = su compañero (bot del anfitrión) */
  static seatOf(sf: number, a = 0): number {
    if (a === 3) return sf ^ 1;
    if (a === 1 || a === 2) return MatchNet.rivalSeats(sf)[a - 1];
    return sf;
  }
  /** actor de un puesto en ESTE teléfono: 0 = mi compañero (ally), 1 y 2 = rivalActors[0 / 1]; -1 = soy yo */
  actorOfSeat(seat?: number): number {
    if (typeof seat !== 'number') return 0;
    if (seat === this.seat) return -1;
    if (seat === (this.seat ^ 1)) return 0;
    return MatchNet.rivalSeats(this.seat).indexOf(seat) + 1;
  }
  /** puesto del actor local `k` (0 = mi compañero, 1 y 2 = rivales) */
  seatOfActor(k: number): number {
    return k === 0 ? this.seat ^ 1 : MatchNet.rivalSeats(this.seat)[k - 1];
  }
  /** ¿el puesto lo ocupa un humano? (al emparejar; el que se va lo sigue el anfitrión con MATE_AWAY) */
  humanSeat(seat: number): boolean {
    return seat === this.seat || !!this.seats[seat];
  }
  /** actor local de un mensaje reenviado (sin puesto: el de siempre) */
  private actorIn(sf: number | undefined, a: number | undefined): number {
    if (this.mode !== '2v2' || typeof sf !== 'number') return a ?? 0;
    return this.actorOfSeat(MatchNet.seatOf(sf, a ?? 0));
  }
  /** ¿hay que espejar lo que manda `sf`? 1v1: siempre; 2v2: solo si es del otro equipo */
  private mirrorFrom(sf: number | undefined): boolean {
    if (this.mode !== '2v2') return true;
    return typeof sf === 'number' && sf >= 2 !== this.seat >= 2;
  }
  /** marcador oficial (por equipo: host = A) visto desde mi equipo (el equipo B lo recibe al revés) */
  private myScore(s: ScoreMsg): ScoreMsg {
    if (typeof s?.hs === 'number') this._hostSeat = s.hs;
    if (!this.teamB || !s?.points || !s.games) return s;
    return { points: { host: s.points.guest, guest: s.points.host }, games: { host: s.games.guest, guest: s.games.host } };
  }

  sendState(s: StateMsg) {
    const a = s.a ?? 0;
    const n = this.stateSeqOut[a] ?? 0;
    this.stateSeqOut[a] = (n + 1) % STATE_SEQ_MOD;
    this.transport.emitVolatile(EV.STATE, { ...s, n });
  }

  /**
   * (16-12-2026) ¿Estado nuevo? Descarta los atrasados o repetidos (número `n` menor o igual que el último aplicado de ese
   * actor; con vuelta del contador). Un salto atrás grande (> STATE_SEQ_BACK) es un emisor que reinició (reconexión): se acepta.
   * Sin `n` (versión antigua) se acepta siempre.
   */
  private freshState(s: StateMsg): boolean {
    if (typeof s.n !== 'number') return true;
    const a = s.a ?? 0;
    const last = this.stateSeqIn[a] ?? -1;
    if (last >= 0) {
      const back = (last - s.n + STATE_SEQ_MOD) % STATE_SEQ_MOD; // cuánto más viejo que el último (0 = repetido)
      if (back < STATE_SEQ_BACK) {
        this.staleStates++;
        return false;
      }
    }
    this.stateSeqIn[a] = s.n;
    return true;
  }

  sendHit(h: Omit<HitMsg, 'seq'>) {
    this.trace?.('send', 'hit', h.kind, { seq: this.hitSeq, shot: h.shotKind, power: h.power, inferno: h.inferno, special: h.special, lunge: h.lunge, impact: h.impact, combo: h.combo, defensive: h.defensive, a: h.a });
    this.transport.emit(EV.HIT, { ...h, seq: this.hitSeq++ });
  }

  sendAction(kind: ActionMsg['kind'], data?: ActionMsg['data']) {
    if (kind !== 'ping' && kind !== 'pong') this.trace?.('send', 'action', kind, { sub: typeof data?.kind === 'string' ? data.kind : undefined, grade: typeof data?.grade === 'string' ? data.grade : undefined, a: typeof data?.a === 'number' ? data.a : undefined });
    this.transport.emit(EV.ACTION, { kind, data });
  }

  /** LOG de diagnóstico: un lote de eventos para el servidor (no llega al rival). */
  sendLog(entries: Record<string, number | string | boolean>[]) {
    if (entries.length) this.transport.emit(EV.LOG, { e: entries });
  }

  /** Punto / falta / let decidido aquí (somos el juez de la pelota). `forMe` = el punto es para el jugador local. */
  sendPoint(kind: PointMsg['kind'], forMe: boolean, reason: string, color: string, games?: [number, number]) {
    this.trace?.('send', 'point', kind, { to: forMe ? 'me' : 'opponent', reason });
    this.transport.emit(EV.POINT, { seq: this.pointSeq++, kind, to: forMe ? 'me' : 'opponent', reason, color, games });
  }

  leave() {
    this.transport.emit(EV.LEAVE);
  }
}
