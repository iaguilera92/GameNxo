import Phaser from 'phaser';
import type { Character } from '../objects/Character';

/**
 * (25-11-2026) HERRAMIENTA DE DIAGNÓSTICO: precisión visual de los golpes (raqueta del sprite vs pelota).
 * Solo existe con `localStorage['dev.hitDebug'] = '1'`; sin la bandera la escena ni la crea (coste cero).
 * No cambia nada del juego: solo mide, dibuja dos puntos y escribe en la consola.
 *
 * Por cada golpe (usuario, rival bot, rival online, aliado):
 *   - al aplicarse (MatchScene.hitFxAt): pelota de contacto, posición del personaje, salto de posición en este frame,
 *     lado de la raqueta (facing) vs lado de la pelota, retraso que pidió el sprite (fxDelay) y camino del golpe (why);
 *   - cuando el sprite llega a su frame de impacto (NxoActor.onSwingImpact): ms reales desde el golpe físico, punto de la
 *     cabeza de la raqueta ESTIMADO (tabla CONTACT) y distancia en pantalla a la pelota que se ve en ese momento.
 * En la consola: `__hitLog` (todos los golpes) y `__hitSummary()` (media / máximo por quién y tipo de golpe).
 * Documento: docs/ANALISIS-PRECISION-GOLPES.md.
 */

/**
 * Cabeza de la raqueta en el frame de impacto, MEDIDA A OJO sobre las tiras (las hojas no traen el punto de contacto):
 * fracciones del alto de pie de la hoja (`standHeight`) desde los pies; `dx` + = derecha de la pantalla. `side` = 'facing'
 * multiplica dx por el lado elegido (de espaldas la derecha va a la derecha y el revés a la izquierda); 'fixed' = el dibujo
 * tiene la raqueta siempre en ese lado. Medidas: mai-v2 (espaldas) y nxo-front-v2 / mat-front-v2 (frente), cuadro con el
 * destello (índice 5). Lo exacto es dar el punto por clip desde build-moves (propuesta P1 de docs/ANALISIS-PRECISION-GOLPES.md).
 */
/** `frame` = índice del cuadro donde se midió (el del destello); si el juego para en otro, el punto no vale para ese dibujo */
type Spot = { dx: number; z: number; side: 'facing' | 'fixed'; frame?: number };
const CONTACT_BACK: Record<string, Spot> = {
  forehand: { dx: 0.35, z: 0.63, side: 'facing', frame: 5 },
  backhand: { dx: 0.31, z: 0.79, side: 'facing', frame: 5 },
  volley: { dx: 0.3, z: 0.6, side: 'facing' },
  smash: { dx: 0.1, z: 1.0, side: 'facing' },
  serve: { dx: 0.15, z: 1.05, side: 'fixed' },
  inferno: { dx: 0.3, z: 0.6, side: 'facing' },
  dive: { dx: 0.5, z: 0.2, side: 'facing' },
  other: { dx: 0.3, z: 0.6, side: 'facing' },
};
/** De frente (rival): la derecha Y el revés tocan la pelota a la IZQUIERDA de la pantalla (su mano derecha), con cualquier facing. */
const CONTACT_FRONT: Record<string, Spot> = {
  ...CONTACT_BACK,
  forehand: { dx: -0.27, z: 0.66, side: 'fixed', frame: 5 },
  backhand: { dx: -0.32, z: 0.66, side: 'fixed', frame: 5 },
  serve: { dx: 0.1, z: 1.05, side: 'fixed' },
};
export const CONTACT = { back: CONTACT_BACK, front: CONTACT_FRONT };

export type HitWho = 'usuario' | 'bot' | 'online' | 'aliado' | 'rival2';
export interface HitActor {
  who: HitWho;
  ch: Character;
  x: number;
  y: number;
  dir: number;
  lift?: number;
}
export interface HitRec {
  n: number;
  who: HitWho;
  clip: string;
  why: string;
  /** distancia lógica (reachDist) entre el personaje y la pelota al golpear, en unidades de cancha */
  reach: number;
  /** altura de la pelota al golpear (cancha) */
  ballZ: number;
  /** cuánto se movió el personaje en ESTE frame antes del golpe (cancha); `runStep` = el del frame anterior */
  jump: number;
  runStep: number;
  /** lado de la raqueta (+1 derecha de pantalla) y lado de la pelota respecto al personaje */
  racketSide: number;
  /** lado de la pantalla donde el DIBUJO tiene la raqueta en el frame de impacto (tabla CONTACT) */
  racketScreen: number;
  ballSide: number;
  /** clip real del sprite (pack incluido, p. ej. mai-v2-forehand) */
  anim: string;
  /** cuadro (índice) en que el sprite paró el impacto, y el del contacto dibujado (tabla CONTACT; -1 = sin medir) */
  frame: number;
  drawnContact: number;
  /** pelota cerca del centro del cuerpo (|Δy| ≤ 14): cualquier lado vale */
  centered: boolean;
  sideOk: boolean;
  /** ms que pidió el sprite para el destello (hitFxAt) */
  fxDelay: number;
  /** ms reales desde el golpe físico hasta el frame de impacto del sprite (-1 = no llegó a un frame de impacto) */
  impactMs: number;
  /** impactMs - fxDelay: + = la raqueta llega DESPUÉS del destello */
  fxErr: number;
  /** distancia en pantalla (px de diseño, 720 de ancho) entre la raqueta estimada y la pelota visible, en el frame de impacto */
  distPx: number;
  dxPx: number;
  dyPx: number;
  /** diferencia de altura (cancha) raqueta estimada - pelota en el contacto */
  dz: number;
  grade: 'bien' | 'regular' | 'mal' | '-';
}

type Pending = { rec: HitRec; a: HitActor; t0: number; bz: number };

export class HitDebug {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly hooked = new WeakSet<Character>();
  private readonly pending = new Map<Character, Pending>();
  private readonly last = new Map<Character, { x: number; y: number; step: number }>();
  /** último impacto SIN golpe pendiente (la raqueta llegó ANTES que el golpe físico: remate del bot) */
  private readonly early = new Map<Character, number>();
  private whyNext = '';
  private n = 0;
  readonly log: HitRec[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly actors: () => HitActor[],
    private readonly ballSprite: () => { x: number; y: number },
  ) {
    this.g = scene.add.graphics().setDepth(100000);
    const w = window as unknown as Record<string, unknown>;
    w.__hitLog = this.log;
    w.__hitSummary = () => this.summary();
    console.info('[hitDebug] activo: __hitLog / __hitSummary()');
  }

  /** Al EMPEZAR cada frame: posición de cada personaje (para medir el salto dentro del frame del golpe). */
  frame() {
    this.whyNext = ''; // la etiqueta solo vale para un golpe de este mismo frame
    for (const a of this.actors()) {
      this.hook(a.ch);
      const p = this.last.get(a.ch);
      this.last.set(a.ch, { x: a.x, y: a.y, step: p ? Math.hypot(a.x - p.x, a.y - p.y) : 0 });
    }
  }

  /** Camino del próximo golpe (forcedHit, lungeShot, slowmoShot, fireImpact, dashBall, snap...). */
  why(tag: string) {
    this.whyNext = this.whyNext ? `${this.whyNext}+${tag}` : tag;
  }

  /** Lo llama MatchScene.hitFxAt (física ya aplicada). `vx` = velocidad de la pelota ya golpeada (decide de qué lado salió). */
  hit(fxDelay: number, bx: number, by: number, bz: number, vx: number) {
    const side = this.actors().filter((a) => (vx >= 0 ? a.dir > 0 : a.dir < 0));
    if (!side.length) return;
    const a = side.reduce((m, c) => (Math.hypot(c.x - bx, c.y - by) < Math.hypot(m.x - bx, m.y - by) ? c : m));
    this.hook(a.ch);
    const prev = this.last.get(a.ch);
    const info = a.ch.debugInfo();
    const racketSide = a.ch.facing;
    const ballSide = Math.sign(by - a.y) || racketSide;
    const rec: HitRec = {
      n: ++this.n,
      who: a.who,
      clip: clipOf(info?.anim ?? ''),
      why: this.whyNext || 'normal',
      reach: r1(Math.hypot(bx - (a.x + a.dir * 15), (by - a.y) * 1.25)),
      ballZ: r1(bz),
      jump: prev ? r1(Math.hypot(a.x - prev.x, a.y - prev.y)) : 0,
      runStep: prev ? r1(prev.step) : 0,
      racketSide,
      racketScreen: racketSide,
      ballSide,
      anim: info?.anim ?? '',
      centered: Math.abs(by - a.y) <= 14,
      frame: -1,
      drawnContact: -1,
      sideOk: Math.abs(by - a.y) <= 14 || racketSide === ballSide,
      fxDelay: Math.round(fxDelay),
      impactMs: -1,
      fxErr: 0,
      distPx: -1,
      dxPx: 0,
      dyPx: 0,
      dz: 0,
      grade: '-',
    };
    this.whyNext = '';
    // un golpe anterior del mismo personaje que no llegó a su impacto se cierra sin medida
    const old = this.pending.get(a.ch);
    if (old) this.close(old);
    const p: Pending = { rec, a, t0: this.scene.time.now, bz };
    this.pending.set(a.ch, p);
    // la raqueta ya pasó por el impacto en los últimos 400 ms (golpe empezado antes): se mide ahora, con impacto NEGATIVO
    const e = this.early.get(a.ch);
    this.early.delete(a.ch);
    if (e !== undefined && p.t0 - e <= 400 && info?.state === 'swing') return this.measure(p, e);
    // sin frame de impacto (saque ya en marcha, golpe sin clip, estirada...): se cierra a los 600 ms
    this.scene.time.delayedCall(600, () => {
      if (this.pending.get(a.ch) === p) this.close(p);
    });
  }

  private hook(ch: Character) {
    if (this.hooked.has(ch)) return;
    this.hooked.add(ch);
    ch.onSwingImpact = () => this.impact(ch);
  }

  private impact(ch: Character) {
    const p = this.pending.get(ch);
    if (!p) return void this.early.set(ch, this.scene.time.now);
    this.measure(p, this.scene.time.now);
  }

  private measure(p: Pending, at: number) {
    const ch = p.a.ch;
    const { rec, a } = p;
    rec.impactMs = Math.round(at - p.t0);
    rec.fxErr = rec.impactMs - rec.fxDelay;
    const tbl = a.dir > 0 ? CONTACT.back : CONTACT.front;
    const c = tbl[rec.clip] ?? tbl.other;
    rec.frame = ch.debugInfo()?.frame ?? -1;
    rec.drawnContact = c.frame ?? -1;
    const dx = (c.side === 'facing' ? c.dx * ch.facing : c.dx) * (ch.swingMirror ? -1 : 1);
    const pt = ch.debugPoint(dx, c.z) ?? { x: ch.x + dx * 150 * ch.scaleX, y: ch.y - c.z * 150 * ch.scaleY };
    const rx = pt.x;
    const ry = pt.y;
    const sideX = Math.sign(dx) || 1;
    rec.racketScreen = sideX;
    rec.sideOk = rec.centered || sideX === rec.ballSide;
    const b = this.ballSprite();
    rec.dxPx = r1(b.x - rx);
    rec.dyPx = r1(b.y - ry);
    rec.distPx = r1(Math.hypot(rec.dxPx, rec.dyPx));
    // altura de la raqueta en z de cancha: la de la pelota que se ve en ese punto de la pantalla (misma profundidad)
    rec.dz = r1((b.y - ry) / zPx(this.scene, a));
    this.draw(rx, ry, b.x, b.y, rec.distPx);
    this.close(p);
    // con dev.hitDebugPause = '1' el partido se congela en el frame de impacto (para mirarlo / capturarlo); __hitResume() sigue
    if (localStorage.getItem('dev.hitDebugPause') === '1') {
      const sc = this.scene.scene;
      (window as unknown as Record<string, unknown>).__hitResume = () => sc.resume();
      sc.pause();
    }
  }

  private close(p: Pending) {
    if (this.pending.get(p.a.ch) === p) this.pending.delete(p.a.ch);
    const r = p.rec;
    if (this.log.includes(r)) return;
    r.grade = grade(r);
    this.log.push(r);
    console.info(
      `[hit] #${r.n} ${r.who} ${r.anim || r.clip} (${r.why}) dist=${r.distPx}px dz=${r.dz} impacto=${r.impactMs}ms cuadro=${r.frame}${r.drawnContact >= 0 && r.frame !== r.drawnContact ? `(contacto dibujado en ${r.drawnContact})` : ''} fx=${r.fxDelay}ms err=${r.fxErr}ms salto=${r.jump} (paso ${r.runStep}) lado=${r.sideOk ? 'ok' : 'MAL'} alcance=${r.reach} → ${r.grade}`,
    );
  }

  private draw(rx: number, ry: number, bx: number, by: number, d: number) {
    const g = this.g;
    g.clear();
    const col = d <= 25 ? 0x33ff66 : d <= 55 ? 0xffcc00 : 0xff3344;
    g.lineStyle(2, col, 1).lineBetween(rx, ry, bx, by);
    g.fillStyle(0xffee00, 1).fillCircle(rx, ry, 6); // raqueta (estimada)
    g.fillStyle(0x00e5ff, 1).fillCircle(bx, by, 5); // pelota visible
    this.scene.time.delayedCall(700, () => g.clear());
  }

  /** Tabla por quién + tipo de golpe: media y máximo de distancia, ms y salto. */
  summary() {
    const groups = new Map<string, HitRec[]>();
    for (const r of this.log) {
      const key = `${r.who} · ${r.clip} · ${r.why}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    const rows: Record<string, unknown>[] = [];
    for (const [key, rs] of groups) {
      const m = rs.filter((r) => r.distPx >= 0);
      const avg = (f: (r: HitRec) => number, xs = m) => (xs.length ? r1(xs.reduce((s, r) => s + f(r), 0) / xs.length) : '-');
      const max = (f: (r: HitRec) => number, xs = m) => (xs.length ? r1(Math.max(...xs.map(f))) : '-');
      rows.push({
        golpe: key,
        n: rs.length,
        sinImpacto: rs.length - m.length,
        distMedia: avg((r) => r.distPx),
        distMax: max((r) => r.distPx),
        impactoMs: avg((r) => r.impactMs),
        errFxMs: avg((r) => r.fxErr),
        saltoMedio: avg((r) => r.jump, rs),
        saltoMax: max((r) => r.jump, rs),
        ladoMal: rs.filter((r) => !r.sideOk).length,
        mal: rs.filter((r) => r.grade === 'mal').length,
      });
    }
    console.table(rows);
    return rows;
  }
}

/** px de mundo por unidad z de cancha a la profundidad del personaje (VIEW.Z_K × escala de perspectiva) */
function zPx(_scene: Phaser.Scene, a: HitActor) {
  return 0.75 * ((a.ch.scaleX || 0.58) / 0.58);
}

function r1(v: number) {
  return Math.round(v * 10) / 10;
}

function clipOf(anim: string) {
  if (anim.includes('inferno') || anim.includes('ulti')) return 'inferno';
  if (anim.includes('serve')) return 'serve';
  if (anim.includes('smash')) return 'smash';
  if (anim.includes('volley')) return 'volley';
  if (anim.includes('dive')) return 'dive';
  if (anim.includes('backhand')) return 'backhand';
  if (anim.includes('forehand')) return 'forehand';
  return 'other';
}

/** bien: raqueta a ≤25 px, ≤40 ms de desfase y sin salto visible; mal: >55 px, >90 ms, salto >25 o lado equivocado. */
function grade(r: HitRec): HitRec['grade'] {
  if (r.distPx < 0) return r.jump > 25 || !r.sideOk ? 'mal' : '-';
  if (r.distPx > 55 || (r.drawnContact >= 0 && r.frame !== r.drawnContact) || Math.abs(r.fxErr) > 90 || r.jump > 25 || !r.sideOk) return 'mal';
  if (r.distPx > 25 || Math.abs(r.fxErr) > 40 || r.jump > 10) return 'regular';
  return 'bien';
}
