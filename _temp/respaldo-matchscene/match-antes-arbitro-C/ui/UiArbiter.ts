/**
 * TEMA: ÁRBITRO DE INTERFAZ del partido (paso 7, docs/ANALISIS-PARTIR-MATCHSCENE.md C.6 y A.2). Cada fuente (COMBO, meteoro, tiempo lento,
 *       guía…) PIDE lo que quiere con set(fuente, pedido) y lo suelta con release(fuente); el árbitro compone todos los pedidos con reglas
 *       fijas (sin prioridades): opacidad = la más baja, visible = si alguien oculta queda oculto, realce = el más alto, y lo que la guía
 *       pone en `focus` queda a 1 y visible. Así desaparece "guardar y restaurar": soltar no puede devolver un valor viejo encima de otro.
 * HOY ESCRIBE: el REALCE (parte A: depthBoost de jugador, pelota, rival y otros actores) y la VISIBILIDAD (parte B, cambio 979: joystick,
 *      DEFENSIVO, ESPECIAL, los dos botones de saque y los emotes, con su focus). La opacidad (marcador, controlsDim) se compone (state())
 *      pero todavía no se escribe: parte C.
 * NO HACE: `enabled` ni los candados (paintLocks): no son visibilidad. Los demás botones (RENDIRSE, AUTO, PRUEBAS, barra del COMBO) y el
 *          marcador siguen con su guardar y restaurar hasta su parte.
 * CASO ACEPTADO (cambio 978, usuario): el APOCALIPSIS pide la pelota a 9003 con luz y a 0 sin luz ('apoc'). Su 0 ya no baja lo que pide otro:
 *      si la LEGENDARIA empieza con el oscuro de TIEMPO LENTO apagándose, 'slow' sigue pidiendo 6000 y la pelota queda en 6000 (antes 0)
 *      mientras no hay luz. Queda bajo el negro del APOCALIPSIS (9000): sin diferencia visible.
 * ESTADO PROPIO (private): pedidos por fuente (con sus destinos de realce ya resueltos al pedir).
 * ESCRIBE COMPARTIDO: depthBoost de los destinos (Actor / Ball): al pedir o soltar, solo si el valor compuesto es distinto del que tienen.
 *      Es el ÚNICO que escribe depthBoost en el partido. La visibilidad de los controles, por las funciones de bindControls(), solo cuando
 *      cambia lo compuesto (ServeButton.show reinicia el botón y Emotes.setVisible(false) cierra el menú: no se repiten en cada cuadro).
 * LEE: los destinos actuales al pedir (player / ball / bot de la escena, por las funciones de UiTargets).
 * ETAPA del cuadro: set / release cuando ocurre (por evento o por cuadro); apply(dtMs) en el finally de MatchScene.update() (corre SIEMPRE,
 *      también cuando una etapa corta el cuadro). CICLO: reset() en MatchScene.create (la escena se reutiliza: actores nuevos).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (cada teléfono compone lo suyo; nada de esto va por la red).
 * Puro (sin Phaser): las reglas se prueban en tests/uiArbiter.test.ts.
 */

/** lo que tiene realce: Actor y Ball (su depthBoost se suma a la profundidad al dibujarse) */
export interface BoostTarget {
  depthBoost?: number;
}
/** quién pide (una fuente = un pedido; el mismo nombre reemplaza el pedido anterior) */
export type UiSource = string;
/** lo que se le puede enseñar sí o sí (excepción de la guía) */
export type UiFocus = 'smash' | 'dash' | 'joy' | 'serve' | 'emotes';
export interface UiRequest {
  /** opacidad del marcador (0..1) */
  hud?: number;
  /** opacidad de los controles (0..1) */
  controlsDim?: number;
  joystick?: boolean;
  dash?: boolean;
  smash?: boolean;
  /** los dos botones de saque (si no se dan serveNormal / serveSpin) */
  serveBtns?: boolean;
  serveNormal?: boolean;
  serveSpin?: boolean;
  emotes?: boolean;
  /** realce del jugador, de la pelota y del rival actual (this.bot al pedir) */
  playerBoost?: number;
  ballBoost?: number;
  rivalBoost?: number;
  /** realce de otros actores (2v2: el compañero, los dos rivales…) */
  boosts?: readonly (readonly [BoostTarget, number])[];
  /** la guía enseña esto: queda a 1 y visible aunque otro lo oculte */
  focus?: readonly UiFocus[];
}
export interface UiTargets {
  player(): BoostTarget;
  ball(): BoostTarget;
  bot(): BoostTarget;
}
/** los controles cuya visibilidad decide el árbitro */
export type VisKey = 'joystick' | 'dash' | 'smash' | 'serveNormal' | 'serveSpin' | 'emotes';
export const VIS_KEYS: readonly VisKey[] = ['joystick', 'dash', 'smash', 'serveNormal', 'serveSpin', 'emotes'];
/** cómo se muestra / oculta cada control en la escena */
export type UiControls = Record<VisKey, (on: boolean) => void>;
/** lo compuesto de la interfaz (sin el realce) */
export interface UiState {
  hud: number;
  controlsDim: number;
  joystick: boolean;
  dash: boolean;
  smash: boolean;
  serveNormal: boolean;
  serveSpin: boolean;
  emotes: boolean;
}

// --- reglas de composición (C.6), puras
/** opacidad: la más baja de lo pedido; sin pedidos = 1 */
export const composeOpacity = (values: readonly number[]) => (values.length ? Math.min(...values) : 1);
/** visible: si alguien lo oculta, queda oculto; sin pedidos = visible */
export const composeVisible = (values: readonly boolean[]) => values.every((v) => v);
/** realce: el más alto; sin pedidos = 0 */
export const composeBoost = (values: readonly number[]) => (values.length ? Math.max(0, ...values) : 0);

const FOCUS_OF: Record<VisKey, UiFocus> = { joystick: 'joy', dash: 'dash', smash: 'smash', serveNormal: 'serve', serveSpin: 'serve', emotes: 'emotes' };

interface Held {
  r: UiRequest;
  boosts: Map<BoostTarget, number>;
}

export class UiArbiter {
  private readonly held = new Map<UiSource, Held>();
  private controls?: UiControls;
  /** lo último que se escribió en cada control */
  private shown: Partial<Record<VisKey, boolean>> = {};

  constructor(private readonly targets: UiTargets) {}

  /** pide (dura hasta release). El mismo `src` reemplaza su pedido anterior. */
  set(src: UiSource, r: UiRequest) {
    const before = this.held.get(src);
    const boosts = this.resolveBoosts(r);
    this.held.set(src, { r, boosts });
    this.writeBoosts([...(before?.boosts.keys() ?? []), ...boosts.keys()]);
    this.writeVisible();
  }

  /** suelta el pedido de `src` (si no tenía, nada) */
  release(src: UiSource) {
    const before = this.held.get(src);
    if (!before) return;
    this.held.delete(src);
    this.writeBoosts([...before.boosts.keys()]);
    this.writeVisible();
  }

  /** (parte B) los controles de este partido y cómo están ahora (para no volver a escribir lo mismo) */
  bindControls(c: UiControls, now: Record<VisKey, boolean>) {
    this.controls = c;
    this.shown = { ...now };
    this.writeVisible();
  }

  /** ¿`src` tiene un pedido? */
  has(src: UiSource) {
    return this.held.has(src);
  }

  /** partido nuevo (la escena se reutiliza): sin pedidos, sin tocar a nadie */
  reset() {
    this.held.clear();
    this.controls = undefined;
    this.shown = {};
  }

  /** cada cuadro, en el finally de update(): la visibilidad compuesta (si cambió; el realce ya se escribió al pedir / soltar). Parte C: opacidad */
  apply(_dtMs: number) {
    this.writeVisible();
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
    const num = (k: 'hud' | 'controlsDim') => composeOpacity(reqs.map((r) => r[k]).filter((v): v is number => v !== undefined));
    const vis = (k: VisKey) => {
      if (focus.has(FOCUS_OF[k])) return true;
      const own = (r: UiRequest) => (k === 'serveNormal' || k === 'serveSpin' ? r[k] ?? r.serveBtns : r[k]);
      return composeVisible(reqs.map(own).filter((v): v is boolean => v !== undefined));
    };
    return {
      hud: num('hud'),
      controlsDim: num('controlsDim'),
      joystick: vis('joystick'),
      dash: vis('dash'),
      smash: vis('smash'),
      serveNormal: vis('serveNormal'),
      serveSpin: vis('serveSpin'),
      emotes: vis('emotes'),
    };
  }

  /** opacidad de un control con el focus de la guía (lo enfocado queda a 1) */
  controlAlpha(f: UiFocus) {
    const reqs = [...this.held.values()].map((h) => h.r);
    if (reqs.some((r) => r.focus?.includes(f))) return 1;
    return this.state().controlsDim;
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

  /** escribe la visibilidad compuesta de los controles que cambiaron */
  private writeVisible() {
    const c = this.controls;
    if (!c) return;
    const s = this.state();
    for (const k of VIS_KEYS) {
      if (this.shown[k] === s[k]) continue;
      this.shown[k] = s[k];
      c[k](s[k]);
    }
  }

  /** escribe el realce compuesto de esos destinos, solo si cambia */
  private writeBoosts(ts: BoostTarget[]) {
    for (const t of new Set(ts)) {
      const v = this.boostOf(t);
      if ((t.depthBoost ?? 0) !== v) t.depthBoost = v;
    }
  }
}
