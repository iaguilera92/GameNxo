import Phaser from 'phaser';

/**
 * (18-12-2026, usuario: "no me deja entrar a ningún módulo; no podemos quedarnos en un cargando eterno") carga en SEGUNDO PLANO, por GRUPOS y con
 * PRIORIDAD, de lo que necesitan los módulos de PERSONALIZAR (demostraciones EN ACCIÓN, ULTI, CARGANDO GOLPE, MASCOTAS…).
 *
 * QUÉ HACE
 * - `add(id, queue)`: arma los archivos de un grupo en el cargador y los aparta (no se piden aún). Se dan al cargador de a poco (`CHUNK` archivos)
 *   y solo cuando está libre: el juego no se traba y el evento COMPLETE del cargador sigue llegando tras cada trozo (otros códigos lo esperan).
 * - `need(queue, groups)`: lo que el jugador pide AHORA pasa al FRENTE de la cola del cargador (delante de lo del fondo que aún no salió) y se
 *   recuerda como urgente.
 * - `waitFor(ready, cb)`: llama `cb(true)` cuando `ready()` se cumple; `cb(false)` si ya no queda nada urgente por bajar y sigue sin cumplirse (algo
 *   falló) o pasado el tope (`timeoutMs`). NUNCA queda esperando para siempre. No depende del evento COMPLETE (un archivo colgado no lo bloquea):
 *   revisa en cada archivo terminado y con un pulso cada `TICK_MS`.
 * - Pone un tope a cada descarga (`XHR_TIMEOUT_MS`): una petición colgada termina en error y la cola sigue.
 *
 * QUÉ NO HACE: no dibuja nada (el aviso es ui/loadingSpinner.ts) ni decide qué archivos lleva cada grupo (eso lo arma quien lo usa).
 */
type LoadFile = Phaser.Loader.File;
const C = Phaser.Loader;
const DONE_STATES = new Set<number>([C.FILE_FAILED, C.FILE_ERRORED, C.FILE_COMPLETE, C.FILE_DESTROYED, C.FILE_PENDING_DESTROY]);
/** archivos que se dan al cargador cada vez en segundo plano (pocos: así lo pedido espera como mucho a estos) */
const CHUNK = 2;
/** pulso de revisión (por si un evento no llega) */
const TICK_MS = 200;
/** tope de cada descarga */
const XHR_TIMEOUT_MS = 20000;

interface Group {
  id: string;
  files: LoadFile[];
  onDone?: () => void;
  doneCalled: boolean;
}
interface Waiter {
  ready: () => boolean;
  groups: string[];
  cb: (ok: boolean) => void;
  until: number;
}

export class DemoFxLoader {
  private groups = new Map<string, Group>();
  private order: string[] = [];
  /** archivos del fondo que aún no se dieron al cargador */
  private stash: { id: string; file: LoadFile }[] = [];
  /** lo que el jugador pidió (pasa delante) */
  private urgent = new Set<LoadFile>();
  private waiters: Waiter[] = [];
  private dead = false;
  private tick?: Phaser.Time.TimerEvent;

  constructor(private readonly scene: Phaser.Scene) {
    const load = scene.load;
    if (!load.xhr.timeout) load.xhr.timeout = XHR_TIMEOUT_MS;
    load.on(C.Events.COMPLETE, this.onEvent);
    load.on(C.Events.FILE_COMPLETE, this.onEvent);
    load.on(C.Events.FILE_LOAD_ERROR, this.onEvent);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy);
    this.tick = scene.time.addEvent({ delay: TICK_MS, loop: true, callback: this.onEvent });
  }

  private get list() {
    return (this.scene.load as unknown as { list: Phaser.Structs.Set<LoadFile> }).list;
  }

  /** Corre `queue` y devuelve los archivos que agregó al cargador. `keep` = dejarlos en la cola (si no, se apartan). */
  private capture(queue: () => void, keep: boolean): LoadFile[] {
    const ls = this.list;
    const before = new Set<LoadFile>(ls.entries);
    queue();
    const mine = ls.entries.filter((f) => !before.has(f));
    if (!keep) for (const f of mine) ls.delete(f);
    return mine;
  }

  /** Registra (o amplía) un grupo de fondo: `queue` arma sus archivos en el cargador y aquí se apartan para darlos de a poco. */
  add(id: string, queue: () => void, onDone?: () => void) {
    const files = this.capture(queue, false);
    let g = this.groups.get(id);
    if (!g) {
      g = { id, files: [], onDone, doneCalled: false };
      this.groups.set(id, g);
      this.order.push(id);
    }
    g.files.push(...files);
    if (files.length) g.doneCalled = false;
    for (const f of files) this.stash.push({ id, file: f });
    this.onEvent();
  }

  /** ¿Terminó (cargó, falló o lo bajó otro) este archivo? */
  private fileDone(f: LoadFile): boolean {
    if (DONE_STATES.has(f.state) || f.hasCacheConflict()) return true;
    // apartado o en la cola: aún no
    if (f.state !== C.FILE_PENDING) return false;
    if (this.stash.some((s) => s.file === f)) return false;
    return !this.inLoader(f); // no se pidió porque ya lo bajaba otro: terminó cuando ese ya no está en el cargador
  }
  private inLoader(f: LoadFile): boolean {
    const L = this.scene.load as unknown as { list: Phaser.Structs.Set<LoadFile>; inflight: Phaser.Structs.Set<LoadFile>; queue: Phaser.Structs.Set<LoadFile> };
    const same = (x: LoadFile) => x === f || (x.type === f.type && x.key === f.key);
    return L.list.entries.some(same) || L.inflight.entries.some(same) || L.queue.entries.some(same);
  }

  isReady(ids: string[]): boolean {
    return ids.every((id) => this.groups.get(id)?.files.every((f) => this.fileDone(f)) ?? true);
  }
  /** avance 0..1 de esos grupos y de lo urgente (para la barra) */
  progress(ids: string[]): number {
    const files = new Set<LoadFile>(this.urgent);
    for (const id of ids) for (const f of this.groups.get(id)?.files ?? []) files.add(f);
    if (!files.size) return 1;
    let done = 0;
    for (const f of files) if (this.fileDone(f)) done++;
    return done / files.size;
  }

  /**
   * Lo pide el jugador: los archivos de `queue` (si se da) y lo pendiente de `groups` pasan al FRENTE de la cola del cargador, delante de lo del
   * fondo que aún no salió, y arranca el cargador.
   */
  need(queue?: () => void, groups: string[] = []) {
    if (this.dead) return;
    const fresh = queue ? this.capture(queue, false) : [];
    const take: LoadFile[] = [...fresh];
    this.stash = this.stash.filter((s) => {
      if (!groups.includes(s.id)) return true;
      take.push(s.file);
      return false;
    });
    const load = this.scene.load;
    const ls = this.list;
    // lo que espera en la cola (aún sin salir) va detrás de lo pedido
    const rest = ls.entries.slice();
    for (const f of rest) ls.delete(f);
    for (const f of take) {
      if (load.keyExists(f)) continue; // ya lo baja otro (o ya está)
      ls.set(f);
      this.urgent.add(f);
    }
    for (const f of rest) ls.set(f);
    if (ls.size && !load.isLoading()) load.start();
    this.onEvent();
  }

  /**
   * Llama `cb(true)` cuando `ready()` se cumpla (ya, si se cumple). `cb(false)` si ya no queda nada urgente ni de `groups` por bajar y sigue sin
   * cumplirse (falló), o tras `timeoutMs`. Devuelve la función que cancela la espera.
   */
  waitFor(ready: () => boolean, cb: (ok: boolean) => void, o: { groups?: string[]; timeoutMs?: number } = {}): () => void {
    if (ready()) {
      cb(true);
      return () => undefined;
    }
    const w: Waiter = { ready, groups: o.groups ?? [], cb, until: this.scene.time.now + (o.timeoutMs ?? 15000) };
    this.waiters.push(w);
    return () => {
      this.waiters = this.waiters.filter((x) => x !== w);
    };
  }

  /** `need` + `waitFor` de unos grupos */
  whenReady(ids: string[], cb: (ok: boolean) => void, timeoutMs?: number): () => void {
    this.need(undefined, ids);
    return this.waitFor(() => this.isReady(ids), cb, { groups: ids, timeoutMs });
  }

  private readonly onEvent = () => {
    if (this.dead) return;
    for (const f of [...this.urgent]) if (this.fileDone(f)) this.urgent.delete(f);
    for (const g of this.groups.values()) {
      if (!g.doneCalled && g.files.every((f) => this.fileDone(f))) {
        g.doneCalled = true;
        g.onDone?.();
      }
    }
    const now = this.scene.time.now;
    for (const w of [...this.waiters]) {
      let ok: boolean | undefined;
      if (w.ready()) ok = true;
      else if (now >= w.until) ok = false;
      else if (!this.urgent.size && this.isReady(w.groups) && !this.scene.load.isLoading()) ok = false; // ya no llega nada más para esto
      if (ok === undefined) continue;
      this.waiters = this.waiters.filter((x) => x !== w);
      w.cb(ok);
    }
    this.pump();
  };

  /** Si el cargador está libre y queda algo del fondo, le da el siguiente trozo. */
  private pump() {
    if (this.dead || !this.scene.sys.isActive()) return;
    const load = this.scene.load;
    if (load.isLoading() || !this.stash.length) return;
    const ls = this.list;
    this.stash.sort((a, b) => this.order.indexOf(a.id) - this.order.indexOf(b.id));
    let n = 0;
    while (this.stash.length && n < CHUNK) {
      const s = this.stash.shift()!;
      if (load.keyExists(s.file)) continue; // ya se cargó por otro lado (p. ej. las hojas del personaje de una demostración)
      ls.set(s.file);
      n++;
    }
    if (n) load.start();
  }

  private readonly destroy = () => {
    this.dead = true;
    this.tick?.remove(false);
    this.waiters = [];
    this.stash = [];
    this.urgent.clear();
    const load = this.scene.load;
    load?.off(C.Events.COMPLETE, this.onEvent);
    load?.off(C.Events.FILE_COMPLETE, this.onEvent);
    load?.off(C.Events.FILE_LOAD_ERROR, this.onEvent);
  };
}
