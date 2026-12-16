/**
 * TEMA: ÁRBITRO DE INTERFAZ del partido (paso 7, docs/ANALISIS-PARTIR-MATCHSCENE.md C.6). Cada fuente PIDE con set(fuente, pedido) y suelta con
 *       release(fuente); se compone con reglas fijas: opacidad = la más baja, visible = si alguien oculta queda oculto, realce = el más alto;
 *       lo que la guía pone en focus queda a 1 y visible (bright: solo a 1). Escribe realce (A), visibilidad (B) y opacidad con fundidos (C)
 *       del marcador, joystick, botones, emotes, RENDIRSE, AUTO, franja, barra del COMBO y "pruebas" (enlace: bindMatchUi.ts).
 * NO HACE: enabled, paintLocks ni la profundidad (setDepth / setSpotlight). CASO ACEPTADO (978): con TIEMPO LENTO apagándose al empezar la
 *          LEGENDARIA, la pelota queda en 6000 (no 0) mientras no hay luz, bajo el negro de 9000. Cambios de la parte C: NOTAS, cambio 980.
 * ESTADO PROPIO (private): pedidos por fuente (con su realce resuelto), y por elemento lo último escrito y su fundido.
 * ESCRIBE COMPARTIDO: depthBoost (el único que lo escribe) y visibilidad / opacidad de lo enlazado, solo cuando cambia y en cada fundido.
 * LEE: player / ball / bot al pedir (UiTargets).
 * ETAPA del cuadro: set / release al ocurrir; apply(dtMs) en el finally de update() (SIEMPRE). CICLO: reset() en create; releaseCinematics()
 *      en startPoint (antes hudSafety).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (cada teléfono compone lo suyo). Puro (sin Phaser): tests/uiArbiter.test.ts.
 */

/** lo que tiene realce: Actor y Ball (su depthBoost se suma a la profundidad al dibujarse) */
export interface BoostTarget {
  depthBoost?: number;
}
/** quién pide (una fuente = un pedido; el mismo nombre reemplaza el pedido anterior) */
export type UiSource = string;
/** los elementos de la interfaz que decide el árbitro */
export type UiEl = 'hud' | 'joystick' | 'dash' | 'smash' | 'serveNormal' | 'serveSpin' | 'emotes' | 'surrender' | 'auto' | 'comboHud' | 'backdrop' | 'tests';
/** los que tienen visible pedible (el marcador se oculta con opacidad 0) */
export type VisKey = Exclude<UiEl, 'hud'>;
export const VIS_KEYS: readonly VisKey[] = ['joystick', 'dash', 'smash', 'serveNormal', 'serveSpin', 'emotes', 'surrender', 'auto', 'comboHud', 'backdrop', 'tests'];
/** los controles: su opacidad es la de controlsDim (o 1 con focus / bright) */
const CONTROL_KEYS: readonly VisKey[] = ['joystick', 'dash', 'smash', 'serveNormal', 'serveSpin', 'emotes', 'surrender', 'auto'];
/** se muestran / ocultan siempre de golpe (como antes: el joystick y los emotes no se fundían) */
const INSTANT = new Set<UiEl>(['joystick', 'emotes']);
/** lo que la guía puede enseñar */
export type UiFocus = 'smash' | 'dash' | 'joy' | 'serve' | 'serveNormal' | 'serveSpin' | 'emotes';
export interface UiRequest {
  /** opacidad del marcador (0..1; 0 = oculto) */
  hud?: number;
  /** opacidad de los controles (0..1) */
  controlsDim?: number;
  /** opacidad de la franja de los controles (0..1) */
  backdropAlpha?: number;
  joystick?: boolean;
  dash?: boolean;
  smash?: boolean;
  /** los dos botones de saque (si no se dan serveNormal / serveSpin) */
  serveBtns?: boolean;
  serveNormal?: boolean;
  serveSpin?: boolean;
  emotes?: boolean;
  surrender?: boolean;
  auto?: boolean;
  comboHud?: boolean;
  backdrop?: boolean;
  /** el grupo "pruebas" (personaje, COMBO del rival, PRUEBA, prueba de DUELO, estrellas) */
  tests?: boolean;
  /** realce del jugador, de la pelota y del rival actual (this.bot al pedir) */
  playerBoost?: number;
  ballBoost?: number;
  rivalBoost?: number;
  /** realce de otros actores (2v2: el compañero, los dos rivales…) */
  boosts?: readonly (readonly [BoostTarget, number])[];
  /** la guía enseña esto: queda a 1 y visible aunque otro lo oculte */
  focus?: readonly UiFocus[];
  /** la guía lo pone a opacidad 1 (sin obligarlo a verse) */
  bright?: readonly UiFocus[];
  /** fundido de lo que cambie con este pedido (ms) */
  fadeMs?: number;
}
export interface UiTargets {
  player(): BoostTarget;
  ball(): BoostTarget;
  bot(): BoostTarget;
}
/** cómo se muestra / oculta (y, si tiene, cómo cambia de opacidad) cada elemento en la escena */
export type UiCtl = ((on: boolean) => void) | { show(on: boolean): void; alpha?(a: number): void; visible?(): boolean };
export type UiControls = Partial<Record<UiEl, UiCtl>>;
/** lo compuesto de la interfaz (sin el realce) */
export interface UiState {
  hud: number;
  controlsDim: number;
  backdropAlpha: number;
  joystick: boolean;
  dash: boolean;
  smash: boolean;
  serveNormal: boolean;
  serveSpin: boolean;
  emotes: boolean;
  surrender: boolean;
  auto: boolean;
  comboHud: boolean;
  backdrop: boolean;
  tests: boolean;
}

// --- reglas de composición (C.6), puras
/** opacidad: la más baja de lo pedido; sin pedidos = 1 */
export const composeOpacity = (values: readonly number[]) => (values.length ? Math.min(...values) : 1);
/** visible: si alguien lo oculta, queda oculto; sin pedidos = visible */
export const composeVisible = (values: readonly boolean[]) => values.every((v) => v);
/** realce: el más alto; sin pedidos = 0 */
export const composeBoost = (values: readonly number[]) => (values.length ? Math.max(0, ...values) : 0);

const FOCUS_OF: Partial<Record<UiEl, readonly UiFocus[]>> = {
  joystick: ['joy'], dash: ['dash'], smash: ['smash'], serveNormal: ['serve', 'serveNormal'], serveSpin: ['serve', 'serveSpin'], emotes: ['emotes'],
};
/** fuentes de cinemáticas (releaseCinematics) */
export const CINEMATIC_SOURCES: readonly UiSource[] = ['apocUi', 'sky', 'skyHud', 'combo', 'comboGesture', 'ulti', 'power', 'duel', 'duelBtns', 'duelHud'];

interface Held {
  r: UiRequest;
  boosts: Map<BoostTarget, number>;
}
interface Fade {
  from: number;
  to: number;
  t: number;
  dur: number;
  /** al terminar: se oculta y vuelve a esta opacidad (como el onComplete de antes) */
  hideThen?: number;
}
interface ElState {
  vis: boolean;
  alpha: number;
  fade?: Fade;
}

export class UiArbiter {
  private readonly held = new Map<UiSource, Held>();
  private controls?: UiControls;
  private els: Partial<Record<UiEl, ElState>> = {};

  constructor(private readonly targets: UiTargets) {}

  /** pide (dura hasta release). El mismo `src` reemplaza su pedido anterior. */
  set(src: UiSource, r: UiRequest) {
    const before = this.held.get(src);
    const boosts = this.resolveBoosts(r);
    this.held.set(src, { r, boosts });
    this.writeBoosts([...(before?.boosts.keys() ?? []), ...boosts.keys()]);
    this.writeUi(r.fadeMs ?? 0);
  }

  /** suelta el pedido de `src` (si no tenía, nada); `fadeMs`: lo que cambie, con fundido */
  release(src: UiSource, fadeMs = 0) {
    const before = this.held.get(src);
    if (!before) return;
    this.held.delete(src);
    this.writeBoosts([...before.boosts.keys()]);
    this.writeUi(fadeMs);
  }

  /** (parte C) al empezar el punto (antes hudSafety): suelta las cinemáticas que ya no siguen. `keep`: las que siguen activas */
  releaseCinematics(keep: readonly UiSource[] = []) {
    for (const s of CINEMATIC_SOURCES) if (!keep.includes(s)) this.release(s);
  }

  /** ¿`src` tiene un pedido? */
  has(src: UiSource) {
    return this.held.has(src);
  }

  /** los elementos de este partido y cómo están ahora (visible) para no volver a escribir lo mismo */
  bindControls(c: UiControls, now: Partial<Record<UiEl, boolean>>) {
    this.controls = c;
    const s = this.state();
    this.els = {};
    for (const k of Object.keys(c) as UiEl[]) this.els[k] = { vis: now[k] ?? true, alpha: this.opacityOf(k, s) };
    this.writeUi(0);
  }

  /** vuelve a leer cómo está de verdad un elemento que también cambia solo (la barra del COMBO mientras absorbe) */
  resync(k: UiEl) {
    const c = this.controls?.[k];
    const e = this.els[k];
    if (!e || !c || typeof c === 'function' || !c.visible || e.fade) return;
    e.vis = c.visible();
  }

  /** partido nuevo (la escena se reutiliza): sin pedidos, sin tocar a nadie */
  reset() {
    this.held.clear();
    this.controls = undefined;
    this.els = {};
  }

  /** cada cuadro, en el finally de update(): avanza los fundidos */
  apply(dtMs: number) {
    const c = this.controls;
    if (!c) return;
    for (const k of Object.keys(this.els) as UiEl[]) {
      const e = this.els[k]!;
      const f = e.fade;
      if (!f) continue;
      f.t = Math.min(f.dur, f.t + Math.max(0, dtMs));
      const a = f.from + (f.to - f.from) * (f.dur > 0 ? f.t / f.dur : 1);
      this.alphaTo(k, e, a);
      if (f.t < f.dur) continue;
      e.fade = undefined;
      if (f.hideThen !== undefined) {
        e.vis = false;
        this.show(k, false);
        this.alphaTo(k, e, f.hideThen);
      }
    }
  }

  /** el realce compuesto de un destino (el más alto de los pedidos que lo nombran) */
  boostOf(t: BoostTarget) {
    const vals: number[] = [];
    for (const h of this.held.values()) {
      const v = h.boosts.get(t);
      if (v !== undefined) vals.push(v);
    }
    return composeBoost(vals);
  }

  /** la interfaz compuesta (opacidad, visible y la excepción del focus de la guía) */
  state(): UiState {
    const reqs = [...this.held.values()].map((h) => h.r);
    const focus = new Set(reqs.flatMap((r) => r.focus ?? []));
    const num = (k: 'hud' | 'controlsDim' | 'backdropAlpha') => composeOpacity(reqs.map((r) => r[k]).filter((v): v is number => v !== undefined));
    const vis = (k: VisKey) => {
      if ((FOCUS_OF[k] ?? []).some((f) => focus.has(f))) return true;
      const own = (r: UiRequest) => (k === 'serveNormal' || k === 'serveSpin' ? r[k] ?? r.serveBtns : r[k]);
      return composeVisible(reqs.map(own).filter((v): v is boolean => v !== undefined));
    };
    const out = { hud: num('hud'), controlsDim: num('controlsDim'), backdropAlpha: num('backdropAlpha') } as UiState;
    for (const k of VIS_KEYS) out[k] = vis(k);
    return out;
  }

  /** opacidad de un control con el focus / bright de la guía (queda a 1) */
  controlAlpha(f: UiFocus) {
    const reqs = [...this.held.values()].map((h) => h.r);
    if (reqs.some((r) => r.focus?.includes(f) || r.bright?.includes(f))) return 1;
    return this.state().controlsDim;
  }

  private opacityOf(k: UiEl, s: UiState) {
    if (k === 'hud') return s.hud;
    if (k === 'backdrop') return s.backdropAlpha;
    if (!CONTROL_KEYS.includes(k as VisKey)) return 1;
    const reqs = [...this.held.values()].map((h) => h.r);
    const fs = FOCUS_OF[k] ?? [];
    if (reqs.some((r) => fs.some((f) => r.focus?.includes(f) || r.bright?.includes(f)))) return 1;
    return s.controlsDim;
  }

  private show(k: UiEl, on: boolean) {
    const c = this.controls?.[k];
    if (!c) return;
    if (typeof c === 'function') c(on);
    else c.show(on);
  }

  private alphaTo(k: UiEl, e: ElState, a: number) {
    const c = this.controls?.[k];
    e.alpha = a;
    if (c && typeof c !== 'function') c.alpha?.(a);
  }

  /** visible y opacidad compuestas de cada elemento: escribe lo que cambió (con fundido si `fadeMs` y el elemento se funde) */
  private writeUi(fadeMs: number) {
    if (!this.controls) return;
    const s = this.state();
    for (const k of Object.keys(this.els) as UiEl[]) {
      const e = this.els[k]!;
      const a = this.opacityOf(k, s);
      const want = k === 'hud' ? a > 0 : s[k as VisKey];
      const fade = INSTANT.has(k) ? 0 : fadeMs;
      const c = this.controls[k];
      const hasAlpha = !!c && typeof c !== 'function' && !!c.alpha;
      const goal = e.fade ? (e.fade.hideThen !== undefined ? undefined : e.fade.to) : e.alpha;
      if (want) {
        if (!e.vis || e.fade?.hideThen !== undefined) {
          // aparece (o deja de irse): visible ya; la opacidad, de golpe o con fundido desde 0 (o desde donde iba)
          const from = e.vis ? e.alpha : 0;
          if (!e.vis) {
            e.vis = true;
            this.show(k, true);
          }
          e.fade = undefined;
          if (hasAlpha && fade > 0) {
            this.alphaTo(k, e, from);
            e.fade = { from, to: a, t: 0, dur: fade };
          } else if (hasAlpha) this.alphaTo(k, e, a);
          else e.alpha = a;
        } else if (goal !== a) {
          if (hasAlpha && fade > 0) e.fade = { from: e.alpha, to: a, t: 0, dur: fade };
          else {
            e.fade = undefined;
            if (hasAlpha) this.alphaTo(k, e, a);
            else e.alpha = a;
          }
        }
      } else if (e.vis && e.fade?.hideThen === undefined) {
        // se va: con fundido hasta 0 y después se oculta (y vuelve a su opacidad, como antes el onComplete), o de golpe
        if (hasAlpha && fade > 0) e.fade = { from: e.alpha, to: 0, t: 0, dur: fade, hideThen: k === 'hud' ? 0 : a };
        else {
          e.fade = undefined;
          e.vis = false;
          this.show(k, false);
          if (k === 'hud' && hasAlpha) this.alphaTo(k, e, 0);
        }
      }
    }
  }

  private resolveBoosts(r: UiRequest) {
    const m = new Map<BoostTarget, number>();
    const put = (t: BoostTarget | undefined, v: number | undefined) => {
      if (!t || v === undefined) return;
      m.set(t, Math.max(m.get(t) ?? 0, v));
    };
    put(r.playerBoost !== undefined ? this.targets.player() : undefined, r.playerBoost);
    put(r.ballBoost !== undefined ? this.targets.ball() : undefined, r.ballBoost);
    put(r.rivalBoost !== undefined ? this.targets.bot() : undefined, r.rivalBoost);
    for (const [t, v] of r.boosts ?? []) put(t, v);
    return m;
  }

  /** escribe el realce compuesto de esos destinos, solo si cambia */
  private writeBoosts(ts: BoostTarget[]) {
    for (const t of new Set(ts)) {
      const v = this.boostOf(t);
      if ((t.depthBoost ?? 0) !== v) t.depthBoost = v;
    }
  }
}
