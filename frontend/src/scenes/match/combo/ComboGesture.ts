/**
 * TEMA: figura del COMBO: crear las figuras (createComboGesture), el dedo (begin / endComboGesture, eatGestureDots), el juicio
 * (resolveComboGesture, settleUnresolved, gestureScore, gestureSloppy), el dibujo (drawComboGesture, gestureMorph, drawGestureTapHands), la mira de
 * PRECISIÓN (tapPrecisionTarget, drawPrecisionAim, precisionScan) y el texto y la mano de ayuda. Movido tal cual desde MatchScene.ts.
 * NO HACE: la pausa del COMBO ni su final (ComboCtl.ts), la pantalla dividida (ComboSplit.ts), el COMBO del rival (RemoteComboCtl.ts).
 * ESTADO PROPIO (private): comboGestureHand. El gesto en curso vive en m.comboPause.gesture / .aim (lo crea y limpia la pausa).
 * ESCRIBE COMPARTIDO: m.comboPause.gesture / .aim, el resultado del gesto (m.comboGesturePerfect, comboGestureScore, comboGestureAim,
 * comboStrengthSide, comboAgilitySide, comboSpinSide, comboSpinBulge, comboNoFigure), m.comboGestureTitle / Sub.
 * LEE: m.comboPause, m.comboArmed, m.cameras.main, m.player, m.tut.comboLesson().
 * ETAPA del cuadro: dentro de pausaCombo (tickComboPause dibuja); el dedo llega por los eventos de toque. CICLO: con cada pausa del COMBO.
 * CASOS: usuario ✔ · rival bot — (su figura la dibuja RemoteComboCtl) · rival online — (solo llega su golpe).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X } from '../../../config';
import { GUIDE_HAND, loadGuideHand } from '../../../ui/guideFocus';
import { drawGestureGuide, drawGestureShape, handAt, handStartMs, isArrowShape, shapeLayout, type GestureShape } from '../../../fx/comboGestureFx';
import { COMBO, type ComboKind } from '../../../logic/Combo';
import { PASSIVES } from '../../../domain/characterPassives';
import { textStyle } from '../../../ui/theme';
import { vibrate } from '../../../fx/timingFx';
import { LAT_C, clamp, GESTURE_OK, GESTURE_DEPTH, COMBO_SPLIT, starHue, GESTURE_RESULT_MS, GESTURE_HAND_TURN_MS, GESTURE_NEAR_K, GESTURE_NEAR_MIN, PRECISION_SCAN_MS, FIG_STAGGER_MS, GESTURE_FAST_DONE_MS } from '../constants';

/** `n` puntos repartidos parejo a lo largo de un camino */
function resamplePath(pts: { x: number; y: number }[], n: number): { x: number; y: number }[] {
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = d[d.length - 1] || 1;
  const out: { x: number; y: number }[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const t = (L * k) / (n - 1);
    while (j < pts.length - 1 && d[j] < t) j++;
    const seg = d[j] - d[j - 1] || 1;
    const f = Math.min(1, Math.max(0, (t - d[j - 1]) / seg));
    out.push({ x: pts[j - 1].x + (pts[j].x - pts[j - 1].x) * f, y: pts[j - 1].y + (pts[j].y - pts[j - 1].y) * f });
  }
  return out;
}

export class ComboGesture {
  constructor(private readonly m: MatchScene) {}
  private comboGestureHand?: Phaser.GameObjects.Container;
  gestureScore(gesture: NonNullable<MatchScene['comboPause']>['gesture']) {
    if (!gesture || gesture.completed) return 1;
    if (gesture.sloppy || gesture.selected === null) return 0;
    const f = this.gestureDotsWorld(gesture)[gesture.selected];
    if (!f?.dots.length) return 0;
    return f.dots.filter((_, j) => gesture.eaten.has(`${gesture.selected}:${j}`)).length / f.dots.length;
  }

  /** zoom con el que las figuras del gesto pasan de px de pantalla a mundo: con la pantalla dividida, figK veces más grandes */
  gestureZoom() {
    const z = this.m.cameras.main.zoom;
    const sp = this.m.comboPause?.split;
    return sp ? z / sp.figK : z;
  }

  tapPrecisionTarget(pointer: Phaser.Input.Pointer) {
    const pause = this.m.comboPause;
    const aim = pause?.aim;
    if (!aim || pause.actor !== this.m.player || this.m.paused) return;
    const p = this.m.cameras.main.getWorldPoint(pointer.x, pointer.y);
    let closest = (48 / this.m.cameras.main.zoom) ** 2; // cuadros más grandes: más margen al tocar
    aim.targets.forEach((target, i) => {
      const center = this.m.P(target.x, target.y);
      const dist = Phaser.Math.Distance.Squared(center.x, center.y, p.x, p.y);
      if (dist >= closest) return;
      closest = dist;
      aim.selected = i;
      aim.tapped = true;
    });
  }

  createComboGesture(pause: NonNullable<MatchScene['comboPause']>, kind: ComboKind) {
    const dir = this.m.player.dir > 0 ? 1 : -1;
    const deep = COURT.left + (COURT.right - COURT.left) * 0.77;
    const mid = COURT.left + (COURT.right - COURT.left) * 0.64;
    const y0 = COURT.top + 38;
    const y2 = COURT.bottom - 38;
    const tutorialAgility = kind === 'agility' && this.m.tut.comboLesson();
    // nivel 9, P1: las figuras en el lado del RIVAL (antes en tu T, en tu lado)
    // (usuario) los rayos un poco más arriba (0,6 de la cancha rival, antes 0,52) y más separados (±160, antes ±125)
    const agilityX = NET_X + (COURT.right - NET_X) * 0.6;
    // PRECISIÓN: dos X en las esquinas del fondo rival. Las cuatro zonas siguen existiendo en la mira normal;
    // el gesto del combo ofrece las dos esquinas de fondo, separadas y con espacio para recorrer cada X.
    // PRECISIÓN según dónde usas el COMBO: entre la red y tu T (pasada la línea de saque) -> las 2 X en los extremos de la
    // LÍNEA DE SAQUE rival; detrás de la T (hacia el fondo) -> en las esquinas del FONDO, como antes
    const nearNet = Math.abs(this.m.player.x - NET_X) < (NET_X - COURT.left) * 0.538;
    // (usuario) el círculo del medio de cada X va JUSTO en la esquina de la cancha del 1v1 (línea de fondo o de saque con la lateral); la
    // pelota va al cuadro de la mira de esa X (aimIdx), dentro de la cancha
    const rivalSide = (COURT.right - NET_X) * dir;
    const cornerX = nearNet ? NET_X + rivalSide * 0.538 : NET_X + rivalSide;
    const precisionAimIdx = nearNet ? [2, 3] : [0, 1];
    // (usuario) EFECTO: las flechas más separadas
    const spinY0 = COURT.top + 12;
    const spinY2 = COURT.bottom - 12;
    const targets = kind === 'precision' ? [{ x: cornerX, y: COURT.top }, { x: cornerX, y: COURT.bottom }] : kind === 'spin'
      ? [{ x: deep, y: spinY0 }, { x: deep, y: spinY2 }]
      : kind === 'strength'
        ? [{ x: mid, y: y0 }, { x: mid, y: y2 }] // DOS flechas (antes 3 V invertidas: arriba, centro y abajo)
        : kind === 'agility'
          ? (tutorialAgility ? [{ x: agilityX, y: LAT_C - 160 }, { x: agilityX, y: LAT_C + 160 }] : [{ x: mid, y: y0 }, { x: mid, y: y2 }])
          : [{ x: this.m.player.x, y: this.m.player.y }];
    pause.gesture = {
      kind,
      targets,
      ...(kind === 'precision' ? { aimIdx: precisionAimIdx } : {}),
      // PRECISIÓN con X y EFECTO con cuadrado (antes al revés); dos X en las esquinas del fondo rival
      // EFECTO: 2 FLECHAS CURVAS que se abren hacia tu lado: ')' si tu personaje está a la derecha, '(' a la izquierda
      // (usuario) EFECTO desde el medio (cerca del centro de la T): la de la derecha ')' y la de la izquierda '(' (cada una abre hacia su lado)
      // (usuario) EFECTO: siempre la de tu izquierda '(' y la de tu derecha ')', como la curva del golpe
      // PRECISIÓN: un CÍRCULO (un deslizamiento, se juzga al dar la vuelta) y una X (dos deslizamientos). Antes la lista de
      // PRECISIÓN había quedado dentro de un comentario: la 2.ª figura no tenía forma (se dibujaba como X por defecto) y se cerraba con el 1.er desliz
      shapes: this.comboGestureShapes(kind),
      selected: null,
      completed: false,
      drawing: false,
      points: [],
      graphics: this.m.add.graphics().setDepth(GESTURE_DEPTH),
      createdAt: this.m.time.now,
      eaten: new Map(),
      passes: new Map(),
      strokeHits: new Set(),
      oldStrokes: [],
    };
    loadGuideHand(this.m);
    // la instrucción, desde que sale la figura (antes se llamaba desde el TIEMPO LENTO y casi nunca salía)
    if (this.m.tut.comboLesson()) this.showComboGestureTutorial();
    this.drawComboGesture(pause.gesture);
  }

  /**
   * Figuras del gesto del COMBO (solo el usuario: el bot y el rival online no dibujan figuras).
   * FUERZA, AGILIDAD
   * y PRECISIÓN sacan 2 figuras DISTINTAS al azar en cada COMBO. PRECISIÓN solo de las compactas (van en las esquinas de la cancha; el rayo y la
   * flecha son altos y se saldrían). EFECTO sigue con sus dos flechas curvas '(' y ')' (indican hacia dónde curva el golpe) y RESISTENCIA con
   * el aro del escudo alrededor del personaje. En el tutorial (nivel 9) las figuras de siempre, las que enseña.
   */
  comboGestureShapes(kind: ComboKind): GestureShape[] {
    if (kind !== 'precision' && kind !== 'strength' && kind !== 'agility' && kind !== 'spin') return ['circle'];
    // la misma regla también en el tutorial (antes, 2 rayos / 2 flechas fijas)
    // cada pasiva tiene SU figura y SIEMPRE sale una: AGILIDAD el rayo, PRECISIÓN la X, FUERZA la flecha, EFECTO la flecha
    // curva. La otra varía (nunca la misma) y la propia cae al azar en uno de los dos lugares (los lugares no cambian). EFECTO: su flecha curva
    // abre hacia el lado de su lugar ('(' a tu izquierda, ')' a tu derecha), como el golpe
    const own: Record<'precision' | 'strength' | 'agility' | 'spin', GestureShape> = { agility: 'bolt', precision: 'x', strength: 'arrow', spin: 'curveL' };
    const others: Record<'precision' | 'strength' | 'agility' | 'spin', GestureShape[]> = {
      agility: ['x', 'square', 'circle'],
      precision: ['circle', 'square', 'triangle', 'v'], // compactas: van en las esquinas de la cancha
      strength: ['x', 'circle', 'square', 'triangle', 'v', 'bolt'],
      spin: ['x', 'circle', 'square', 'triangle', 'v'],
    };
    const other = Phaser.Utils.Array.GetRandom(others[kind]);
    const ownAt = Math.random() < 0.5 ? 0 : 1;
    const mine: GestureShape = kind === 'spin' ? (ownAt === 0 ? 'curveL' : 'curveR') : own[kind];
    return ownAt === 0 ? [mine, other] : [other, mine];
  }

  showComboGestureTutorial() {
    if (this.m.comboGestureTitle?.active) return; // se llama en cada cuadro de la pausa: una sola vez
    const W = this.m.scale.width, H = this.m.scale.height;
    // título amarillo "DESLIZA LA FIGURA"; debajo, qué pasa al completarla
    // al medio de la franja de los controles, que se oscurece (tickGuideUiDim)
    // más grande; PRECISIÓN un poco más arriba; FUERZA y EFECTO, ARRIBA DEL RIVAL (abajo tapaba a tu personaje):
    // placeComboGestureText los sigue en cada cuadro
    const kind = this.m.comboPause?.gesture?.kind;
    // con la pantalla dividida, arriba del panel de las figuras (startComboSplit les deja ese espacio)
    // un 5 % más abajo (COMBO_SPLIT.titleY)
    const midY = this.m.comboPause?.split ? COMBO_SPLIT.titleY(H) : H - Math.min(360, H * 0.3) / 2 - (kind === 'precision' ? 46 : 0);
    this.m.comboGestureTitle = this.m.add.text(W / 2, midY - 28, '¡APUNTA Y DESLIZA!', { ...textStyle(54, '#ffd23f'), align: 'center', stroke: '#2a1600', strokeThickness: 9 }).setOrigin(0.5).setScrollFactor(0).setDepth(6070);
    this.m.comboGestureSub = this.m.add.text(W / 2, midY + 26, 'COMPLETA LA FIGURA', { ...textStyle(32, '#ffffff'), align: 'center', stroke: '#071332', strokeThickness: 7 }).setOrigin(0.5).setScrollFactor(0).setDepth(6070);
    this.placeComboGestureText();
    // (cambio 895) la mano ya no va al centro de la pantalla: recorre la figura misma (drawComboGesture)
  }
  /** FUERZA y EFECTO: la instrucción sobre la cabeza del rival (en pantalla, con el zoom de la pausa) */
  placeComboGestureText() {
    const kind = this.m.comboPause?.gesture?.kind;
    if (!this.m.comboGestureTitle?.active || !this.m.comboGestureSub || (kind !== 'strength' && kind !== 'spin') || this.m.comboPause?.split) return;
    const cam = this.m.cameras.main;
    const h = this.m.headPos(this.m.bot);
    const sy = cam.y + (h.y - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2;
    const y = clamp(sy - 110, 60, this.m.scale.height * 0.5);
    this.m.comboGestureTitle.setY(y);
    this.m.comboGestureSub.setY(y + 54);
  }

  hideComboGestureTutorial() {
    this.m.comboGestureTitle?.destroy();
    this.m.comboGestureSub?.destroy();
    this.comboGestureHand?.destroy();
    this.m.comboGestureTitle = undefined;
    this.m.comboGestureSub = undefined;
    this.comboGestureHand = undefined;
  }

  beginComboGesture(pointer: Phaser.Input.Pointer) {
    const pause = this.m.comboPause;
    const gesture = pause?.gesture;
    if (!pause || !gesture || pause.actor !== this.m.player) {
      this.tapPrecisionTarget(pointer);
      return;
    }
    // (usuario) UN SOLO INTENTO, también en el tutorial (antes el nivel 9 dejaba reintentar): la figura se hace bien en el primer deslizamiento
    if (gesture.completed || gesture.failedAt !== undefined) return; // un solo intento: completado o fallado ya no cambia
    if (this.m.time.now < gesture.createdAt) return; // (16-12-2026) aún en la cinemática de entrada: las figuras no salieron
    const p = this.m.cameras.main.getWorldPoint(pointer.x, pointer.y);
    // durante la pausa del COMBO SOLO cuentan los toques sobre las figuras:
    // un toque lejos de todas no elige figura ni dibuja (antes elegía la más cercana y, al soltar, la daba por fallada y salía el golpe). Vale para todas las pasivas
    if (!this.touchOnGestureFig(gesture, p.x, p.y)) return;
    gesture.drawing = true;
    if (gesture.points.length > 1) gesture.oldStrokes.push(gesture.points); // X: el trazo anterior queda dibujado
    gesture.points = [new Phaser.Math.Vector2(p.x, p.y)];
    gesture.strokeHits.clear();
    gesture.strokeLock = undefined; // FLECHA: cada deslizamiento toma un solo trazo
    // el primer toque ELIGE la figura (la más cercana al dedo): las demás se apagan rápido y ya no cuentan
    if (gesture.selected === null) {
      const figs = this.gestureFigs(gesture);
      gesture.selected = figs.reduce((b, f, i) => (Phaser.Math.Distance.Squared(f.cx, f.cy, p.x, p.y) < Phaser.Math.Distance.Squared(figs[b].cx, figs[b].cy, p.x, p.y) ? i : b), 0);
      gesture.chosenAt = this.m.time.now;
    }
    this.eatGestureDots(gesture, p.x, p.y);
    this.drawComboGesture(gesture);
  }

  /** ¿el punto (mundo) cae sobre alguna figura del COMBO (o sobre la ya elegida)? Margen: el radio de sus círculos y un poco más alrededor */
  touchOnGestureFig(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, x: number, y: number) {
    const figs = this.gestureDotsWorld(gesture);
    return figs.some((f, i) => {
      if (gesture.selected !== null && gesture.selected !== i) return false;
      const pad = Math.max(28, f.r * 2.2);
      return f.dots.some((d) => Math.abs(d.x - x) <= pad && Math.abs(d.y - y) <= pad);
    });
  }

  /**
   * cada figura: su centro (mundo) y su dibujo. RESISTENCIA: el aro va SOBRE el escudo (centro y tamaño del escudo azul de la
   * pausa, fx/comboPauseFx.ts; si aún no está, el del escudo naranja)
   */
  gestureFigs(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const zoom = this.gestureZoom();
    const big = this.m.tut.comboLesson();
    return gesture.targets.map((t, i) => {
      const shape = gesture.shapes[i];
      // el aro alrededor del escudo es solo de RESISTENCIA
      if (shape === 'circle' && gesture.kind === 'resistance') {
        const sh = this.m.comboPause?.fx?.shield ?? (this.m.resistAura ? { cx: this.m.resistAura.bubble.x, cy: this.m.resistAura.bubble.y, r: this.m.resistAura.r } : null);
        if (sh) return { cx: sh.cx, cy: sh.cy, layout: shapeLayout(shape, big, sh.r * zoom) };
      }
      const c = this.m.P(t.x, t.y);
      return { cx: c.x, cy: c.y, layout: shapeLayout(shape, big) };
    });
  }
  /** posiciones (mundo) de los círculos de cada figura */
  gestureDotsWorld(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const zoom = this.gestureZoom();
    return this.gestureFigs(gesture).map(({ cx, cy, layout: l }) => ({
      r: l.r,
      center: l.dots.findIndex((d) => Math.abs(d.x) < 0.5 && Math.abs(d.y) < 0.5),
      dots: l.dots.map((d) => ({ x: cx + d.x / zoom, y: cy + d.y / zoom })),
    }));
  }
  /** el dedo pasa por un círculo: desaparece (se anota cuándo, para su animación). Solo los de la figura elegida */
  eatGestureDots(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, x: number, y: number) {
    const zoom = this.gestureZoom();
    const now = this.m.time.now;
    const t = now - gesture.createdAt;
    this.gestureDotsWorld(gesture).forEach((f, i) => {
      if (gesture.selected !== null && gesture.selected !== i) return;
      const reach = (f.r + 16) / zoom;
      const layout = shapeLayout(gesture.shapes[i], this.m.tut.comboLesson());
      const arrow = isArrowShape(gesture.shapes[i]); // también la flecha curva de EFECTO
      f.dots.forEach((d, j) => {
        const key = `${i}:${j}`;
        if (gesture.eaten.has(key) || t - i * FIG_STAGGER_MS < handStartMs(layout) * 0.6) return;
        if (Phaser.Math.Distance.Between(d.x, d.y, x, y) > reach || gesture.strokeHits.has(key)) return;
        // FLECHA: un deslizamiento toma UN trazo (palo o cabeza): el primer círculo propio de un trazo lo fija y los del
        // otro no se borran hasta el siguiente deslizamiento (no se hace toda con un solo deslizamiento). La punta es de los dos
        const owners = layout.dotStrokes[j] ?? [];
        if (arrow && owners.length === 1) {
          if (gesture.strokeLock === undefined) gesture.strokeLock = owners[0];
          else if (gesture.strokeLock !== owners[0]) return;
        }
        gesture.strokeHits.add(key);
        const n = (gesture.passes.get(key) ?? 0) + 1;
        gesture.passes.set(key, n);
        // en la X el círculo del CENTRO queda hasta el 2.º trazo (lo cruzan las dos diagonales)
        // en la FLECHA, la punta también (es del palo y de la cabeza)
        const center = (gesture.shapes[i] === 'x' && f.center === j) || (arrow && owners.length > 1);
        if (n >= (center ? 2 : 1)) gesture.eaten.set(key, now);
      });
    });
  }

  endComboGesture(pointer: Phaser.Input.Pointer) {
    const gesture = this.m.comboPause?.gesture;
    if (!gesture?.drawing) return;
    const p = this.m.cameras.main.getWorldPoint(pointer.x, pointer.y);
    gesture.points.push(new Phaser.Math.Vector2(p.x, p.y));
    this.eatGestureDots(gesture, p.x, p.y);
    gesture.drawing = false;
    // la figura con más círculos borrados: con casi todos (GESTURE_OK) vale; si no, falló. Un toque suelto (sin borrar nada) no cuenta
    const figs = this.gestureDotsWorld(gesture);
    const frac = figs.map((f, i) => f.dots.filter((_, j) => gesture.eaten.has(`${i}:${j}`)).length / Math.max(1, f.dots.length));
    const best = gesture.selected ?? frac.reduce((b, v, i) => (v > frac[b] ? i : b), 0);
    const bounds = gesture.points.reduce((b, q) => b.setSize(Math.max(b.width, Math.abs(q.x - b.x)), Math.max(b.height, Math.abs(q.y - b.y))), new Phaser.Geom.Rectangle(gesture.points[0].x, gesture.points[0].y, 0, 0));
    const spread = gesture.points.length > 3 && Math.max(bounds.width, bounds.height) > 24;
    // también si este deslizamiento no tocó ningún círculo (un toque tras el 1.er trazo de la FLECHA no gasta el 2.º)
    if (!spread && (frac[best] === 0 || gesture.strokeHits.size === 0)) {
      // un toque suelto: no cuenta y se puede elegir otra figura
      gesture.points = [];
      if (!gesture.oldStrokes.length) {
        gesture.selected = null;
        gesture.chosenAt = undefined;
      }
      this.drawComboGesture(gesture);
      return;
    }
    // la X (EFECTO) se hace en DOS deslizamientos (una diagonal y la otra): al soltar no se juzga, se sigue con el otro
    // trazo; se completa al borrar todos sus círculos (moveComboGesture) o, si se acaba la pausa, sale debilitado. Las demás figuras, de un trazo
    // va por la FIGURA (la X la tiene ahora PRECISIÓN), no por la pasiva
    // (usuario: "al hacer los 2 deslizamientos no golpeó") al soltar el 2.º se JUZGA (antes solo contaba borrar todos los círculos): completa o,
    // si no, se ven los fallados y sale el golpe con lo alcanzado
    if (gesture.shapes[best] === 'x' && !gesture.oldStrokes.length) {
      this.drawComboGesture(gesture);
      return;
    }
    // FLECHA (FUERZA): DOS deslizamientos, uno por trazo. Al soltar el 1.º lo hecho queda y se sigue con el otro; al
    // soltar el 2.º se juzga (no hay un 3.º)
    if (isArrowShape(gesture.shapes[best]) && !gesture.oldStrokes.length) {
      this.drawComboGesture(gesture);
      return;
    }
    // (usuario) al soltar se juzga (una figura de un trazo): completa solo si borró casi todos los círculos Y el trazo sigue la figura
    gesture.sloppy = this.gestureSloppy(gesture, best);
    this.resolveComboGesture(gesture, frac[best] >= GESTURE_OK && !gesture.sloppy, best);
  }
  /**
   * (usuario: "si hago cualquier figura hay que detectar que no está ni cerca") ¿el trazo NO se parece a la figura `i`? Cuenta los puntos del
   * trazo que quedan cerca de algún círculo de la figura; con menos de GESTURE_NEAR_MIN de ellos cerca, es un garabato
   */
  /** largo del trazo hecho (mundo) */
  gestureStrokeLen(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    let n = 0;
    for (const pts of [...gesture.oldStrokes, gesture.points]) for (let i = 1; i < pts.length; i++) n += Phaser.Math.Distance.Between(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    return n;
  }
  /** largo de una vuelta a la figura elegida (mundo): suma de los tramos entre sus círculos, cerrando el aro */
  gestureLap(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const d = this.gestureDotsWorld(gesture)[gesture.selected ?? 0]?.dots ?? [];
    let n = 0;
    for (let i = 0; i < d.length; i++) n += Phaser.Math.Distance.Between(d[i].x, d[i].y, d[(i + 1) % d.length].x, d[(i + 1) % d.length].y);
    return n || Infinity;
  }
  gestureSloppy(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, i: number) {
    const f = this.gestureDotsWorld(gesture)[i];
    const pts = [...gesture.oldStrokes.flat(), ...gesture.points];
    if (!f || pts.length < 4) return false;
    const near = ((f.r + 16) / this.gestureZoom()) * GESTURE_NEAR_K;
    const close = pts.filter((q) => f.dots.some((d) => Phaser.Math.Distance.Squared(d.x, d.y, q.x, q.y) <= near * near)).length;
    return close / pts.length < GESTURE_NEAR_MIN;
  }

  /**
   * (16-12-2026, usuario: "aunque lo haga mal debe ir a ese lado") la pausa se acabó con una figura ELEGIDA pero sin juzgar (la X o la
   * flecha a medio hacer, o el dedo aún apoyado): se juzga ahora como fallada, así el golpe va al lado de esa figura, con lo alcanzado. Antes
   * quedaba sin lado (FUERZA y EFECTO seguían al joystick y AGILIDAD iba al azar)
   */
  settleUnresolved(gesture: NonNullable<MatchScene['comboPause']>['gesture']) {
    if (!gesture || gesture.completed || gesture.failedAt !== undefined || gesture.selected === null) return;
    gesture.drawing = false;
    gesture.sloppy = this.gestureSloppy(gesture, gesture.selected);
    this.resolveComboGesture(gesture, false, gesture.selected);
  }

  /** completado (sale el golpe) o fallado; `nearest` = la figura elegida */
  resolveComboGesture(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, ok: boolean, nearest: number) {
    gesture.selected = nearest;
    gesture.completed = ok;
    if (gesture.completed) {
      gesture.completedAt = this.m.time.now;
      // el trazo del dedo se ADAPTA a la figura perfecta (solo la línea) y luego se une a la mira
      gesture.morph = this.gestureMorph(gesture, nearest);
      // figura completa = sale el golpe: la pausa termina en lo que tarda el zoom en volver (COMBO.gestureZoomTransitionMs,
      // se ve el brillo y la mira) y se quita la instrucción. En PRECISIÓN, la pausa termina al llegar a su releaseAtRemaining: se cuenta desde ahí
      const pause = this.m.comboPause;
      if (pause) {
        const release = gesture.kind === 'precision' ? COMBO.precisionReleaseMs : 0;
        // (usuario: "en la partida no vi las líneas al completar la figura") fuera del tutorial la pausa es de 3 s: si la completabas al final
        // quedaban < 0,5 s y se cortaba la línea que se acomoda a la figura y la mira. Ahora siempre queda el tiempo de esa animación, como en el tutorial
        // (16-12-2026, usuario: "al completar una figura bien golpee rápido") ya no espera los 820 ms: la línea se acomoda, la mira se
        // enciende y golpea (GESTURE_FAST_DONE_MS); la cámara sale en ese mismo tiempo (ComboCtl.beginQuickOut)
        pause.remaining = release + GESTURE_FAST_DONE_MS;
        this.m.comboCtl.beginQuickOut(pause, GESTURE_FAST_DONE_MS);
      }
      this.hideComboGestureTutorial();
      this.m.comboPause?.fx?.pulse(); // RESISTENCIA: pulso del escudo al completar la figura
      vibrate(30);
    } else {
      gesture.failedAt = this.m.time.now;
      // (usuario) al soltar sin completar: se ven los círculos acertados y los que no y LUEGO sale el golpe (más flojo, con lo alcanzado)
      gesture.resultAt = this.m.time.now;
      const pause = this.m.comboPause;
      if (pause) pause.remaining = Math.min(pause.remaining, (gesture.kind === 'precision' ? COMBO.precisionReleaseMs : 0) + GESTURE_RESULT_MS);
      this.hideComboGestureTutorial();
    }
    if (gesture.kind === 'precision' && this.m.comboPause?.aim) {
      // la X completada -> su cuadro de la mira (las X pueden ser las del fondo, 0/1, o las de la línea de saque, 2/3)
      const aim = this.m.comboPause.aim;
      // (usuario: "la pelota debe ir siempre a la figura donde inicié el desliz") completada o no, al cuadro de ESA X (aimIdx: fondo 0/1 o saque 2/3)
      aim.selected = gesture.aimIdx?.[nearest] ?? nearest;
      aim.tapped = true;
      aim.releaseAtRemaining = COMBO.precisionReleaseMs;
    }
    // (usuario) EFECTO, FUERZA y AGILIDAD: también sin completarla, el golpe va hacia el lado de la figura que empezaste
    if (gesture.kind === 'spin') {
      this.m.comboSpinSide = nearest === 0 ? -1 : 1;
      // (usuario) la curva se abre hacia el LADO al que va: a tu izquierda '(' y a tu derecha ')' (antes por la forma de la flecha, que fuera
      // del centro era la misma en las dos figuras)
      this.m.comboSpinBulge = this.m.comboSpinSide;
    }
    if (gesture.kind === 'strength') this.m.comboStrengthSide = nearest === 0 ? -1 : 1; // 2 flechas: arriba / abajo
    if (gesture.kind === 'agility') this.m.comboAgilitySide = nearest === 0 ? -1 : 1;
    // AGILIDAD y FUERZA: el golpe va hacia la figura (su lado; la profundidad la pone el golpe: la figura queda cerca de la red)
    this.m.comboGestureAim = gesture.kind === 'agility' || gesture.kind === 'strength' ? { ...gesture.targets[nearest] } : null;
    this.drawComboGesture(gesture);
  }

  /**
   * del trazo del usuario a la figura PERFECTA: los dos caminos con MORPH_N puntos repartidos parejo. En las cerradas (triángulo,
   * cuadrado, aro) la perfecta empieza en el punto más cercano a donde empezaste y va en tu sentido, así la línea se acomoda sin cruzarse
   */
  gestureMorph(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, i: number) {
    const N = 64;
    const zoom = this.gestureZoom();
    const fig = this.gestureFigs(gesture)[i];
    const world = (q: { x: number; y: number }) => ({ x: fig.cx + q.x / zoom, y: fig.cy + q.y / zoom });
    // figuras de DOS trazos (X, flechas): cada deslizamiento se acomoda a SU trazo perfecto (en el orden y sentido en que
    // lo hiciste), y los dos se dibujan por separado (`split`), sin una línea que los una
    const userStrokes = [...gesture.oldStrokes, gesture.points].filter((s) => s.length >= 2).map((s) => s.map((q) => ({ x: q.x, y: q.y })));
    if (fig.layout.strokes.length === 2 && userStrokes.length === 2) {
      const H = N / 2;
      const u = userStrokes.map((s) => resamplePath(s, H));
      const p = fig.layout.strokes.map((s) => resamplePath(s.map(world), H));
      const fit = (a: { x: number; y: number }[], b: { x: number; y: number }[]) => {
        const c = (q: { x: number; y: number }[]) => q.reduce((s, v, k) => s + Math.hypot(v.x - a[k].x, v.y - a[k].y), 0);
        const r = [...b].reverse();
        return c(r) < c(b) ? { pts: r, cost: c(r) } : { pts: b, cost: c(b) };
      };
      const straight = [fit(u[0], p[0]), fit(u[1], p[1])];
      const swapped = [fit(u[0], p[1]), fit(u[1], p[0])];
      const best = straight[0].cost + straight[1].cost <= swapped[0].cost + swapped[1].cost ? straight : swapped;
      return { from: [...u[0], ...u[1]], to: [...best[0].pts, ...best[1].pts], cx: fig.cx, cy: fig.cy, split: H };
    }
    const user = userStrokes.flat();
    const perfect = fig.layout.strokes.flat().map(world);
    if (user.length < 2 || perfect.length < 2) return undefined;
    const from = resamplePath(user, N);
    const shape = gesture.shapes[i];
    const closed = shape === 'triangle' || shape === 'square' || shape === 'circle';
    let to = resamplePath(perfect, N);
    const cost = (c: { x: number; y: number }[]) => c.reduce((s, q, k) => s + Math.hypot(q.x - from[k].x, q.y - from[k].y), 0);
    if (closed) {
      const ring = to.slice(0, N - 1);
      let best = to;
      let bestCost = Infinity;
      for (const dir of [1, -1]) {
        const seq = dir > 0 ? ring : [...ring].reverse();
        for (let s = 0; s < seq.length; s++) {
          const c = Array.from({ length: N }, (_, k) => seq[(s + k) % seq.length]);
          const v = cost(c);
          if (v < bestCost) {
            bestCost = v;
            best = c;
          }
        }
      }
      to = best;
    } else if (cost([...to].reverse()) < cost(to)) to = [...to].reverse();
    return { from, to, cx: fig.cx, cy: fig.cy };
  }

  /**
   * las figuras del gesto son CÍRCULOS del color de la pasiva (fx/comboGestureFx.ts); una mano recorre la primera figura
   * hasta que deslizas. al pasar el dedo los círculos desaparecen y queda la LÍNEA del trazo, con los colores del brillo de la
   * ESTRELLA (arcoíris que cambia, como starPowerFx). Al completar, esa línea se acomoda a la figura perfecta (MORPH_MS), se cierra
   * sobre la MIRA (JOIN_MS) y la mira, del mismo arcoíris, brilla; luego sale el golpe. Al fallar, los círculos se separan y se apagan.
   * Se redibuja en cada cuadro de la pausa (tickComboPause).
   */
  /** línea del trazo, arcoíris de la estrella; se apaga al fallar */
  drawGestureLine(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[], failedAt: number | undefined, zoom: number, now: number, alpha = 1) {
    if (pts.length < 2) return;
    const fade = (failedAt !== undefined ? Math.max(0, 1 - (now - failedAt) / 400) : 1) * alpha;
    if (fade <= 0) return;
    for (let i = 1; i < pts.length; i++) g.lineStyle(16 / zoom, starHue(now, i, 0.62), 0.3 * fade).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    for (let i = 1; i < pts.length; i++) g.lineStyle(7 / zoom, starHue(now, i, 0.7), fade).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  /** la MIRA del arcoíris de la línea, con brillo; `k` 0..1 (aparece) */
  drawRainbowAim(g: Phaser.GameObjects.Graphics, x: number, y: number, zoom: number, now: number, k: number) {
    if (k <= 0) return;
    const col = starHue(now, 0, 0.66);
    const R = (26 * (1.35 - 0.35 * k)) / zoom;
    const glow = 0.35 + 0.25 * Math.sin(now / 70);
    g.fillStyle(col, glow * k).fillCircle(x, y, R + 12 / zoom);
    g.lineStyle(9 / zoom, col, 0.4 * k).strokeCircle(x, y, R);
    g.lineStyle(4 / zoom, col, k).strokeCircle(x, y, R);
    g.lineStyle(1.6 / zoom, 0xffffff, k).strokeCircle(x, y, R);
    const t0 = R * 0.5;
    const t1 = R * 1.5;
    g.lineStyle(4 / zoom, col, k);
    g.lineBetween(x - t1, y, x - t0, y).lineBetween(x + t0, y, x + t1, y).lineBetween(x, y - t1, x, y - t0).lineBetween(x, y + t0, x, y + t1);
    g.fillStyle(0xffffff, k).fillCircle(x, y, 4 / zoom);
  }

  drawComboGesture(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const g = gesture.graphics.clear();
    const color = Object.values(PASSIVES).find((d) => d.id === gesture.kind)?.color ?? 0xffd23f;
    const zoom = this.gestureZoom();
    const now = this.m.time.now;
    const t = now - gesture.createdAt;
    this.placeComboGestureText();
    // (16-12-2026) el "¡APUNTA Y DESLIZA!" del tutorial sale con las figuras, no encima de la cinemática de entrada
    this.m.comboGestureTitle?.setVisible(t >= 0);
    this.m.comboGestureSub?.setVisible(t >= 0);
    let hint: { x: number; y: number; layout: ReturnType<typeof shapeLayout> } | null = null;
    this.gestureFigs(gesture).forEach(({ cx, cy, layout }, i) => {
      const chosen = gesture.selected === i;
      // las que no elegiste se apagan apenas eliges una (con el primer toque)
      const otherAt = gesture.selected !== null && !chosen ? (gesture.chosenAt ?? gesture.completedAt) : undefined;
      // (16-12-2026, usuario) las figuras salen una tras otra, cada una con su destello y su camino tenue (se ve qué figura es y cómo se
      // recorre); el camino se apaga al elegir otra, al completar o al fallar
      const ti = t - i * FIG_STAGGER_MS;
      const guideOff = gesture.completedAt !== undefined || gesture.failedAt !== undefined || otherAt !== undefined;
      drawGestureGuide(g, cx, cy, zoom, layout, color, ti, guideOff ? 0 : 1);
      drawGestureShape(g, cx, cy, zoom, layout, color, {
        t: ti,
        done: gesture.completedAt !== undefined && chosen ? now - gesture.completedAt : undefined,
        other: otherAt !== undefined ? (now - otherAt) * 1.6 : undefined,
        // (usuario) la figura elegida al soltar sin completar no se deshace: muestra acertados (verde) y fallados (rojo)
        fail: gesture.failedAt !== undefined && !(chosen && gesture.resultAt !== undefined) ? now - gesture.failedAt : undefined,
        result: chosen && gesture.resultAt !== undefined ? { ago: now - gesture.resultAt, sloppy: !!gesture.sloppy } : undefined,
        aim: false,
        eatenAgo: (j) => {
          const at = gesture.eaten.get(`${i}:${j}`);
          return at === undefined ? undefined : now - at;
        },
      });
      // (usuario: "la mano en ambas figuras, así sabe que puede elegir") sin elegir, la mano va alternando por cada figura
      const turn = gesture.selected === null ? Math.floor(Math.max(0, t - FIG_STAGGER_MS - handStartMs(layout)) / GESTURE_HAND_TURN_MS) % gesture.targets.length : -1;
      if (hint === null && (gesture.selected === null ? i === turn : chosen)) hint = { x: cx, y: cy, layout };
    });
    const m = gesture.morph;
    if (m && gesture.completedAt !== undefined) {
      // completada: el trazo se ACOMODA a la figura perfecta, luego se une a la MIRA y la mira brilla
      const e = now - gesture.completedAt;
      const MORPH_MS = 200; // (16-12-2026) más corto: el golpe sale a los GESTURE_FAST_DONE_MS
      const JOIN_MS = 150;
      const mk = Phaser.Math.Easing.Cubic.InOut(Math.min(1, e / MORPH_MS));
      const aim = this.m.comboPause?.aim;
      // PRECISIÓN ya sin mira propia: el trazo se cierra sobre su propia figura (antes se unía a la mira)
      void aim;
      const target = { x: m.cx, y: m.cy };
      const jk = Phaser.Math.Easing.Cubic.In(Math.min(1, Math.max(0, (e - MORPH_MS - 30) / JOIN_MS)));
      const pts = m.from.map((q, k) => {
        const px = q.x + (m.to[k].x - q.x) * mk;
        const py = q.y + (m.to[k].y - q.y) * mk;
        return { x: px + (target.x - px) * jk, y: py + (target.y - py) * jk };
      });
      // dos trazos: cada uno por su lado
      if (m.split) {
        this.drawGestureLine(g, pts.slice(0, m.split), undefined, zoom, now, 1 - jk * 0.85);
        this.drawGestureLine(g, pts.slice(m.split), undefined, zoom, now, 1 - jk * 0.85);
      } else this.drawGestureLine(g, pts, undefined, zoom, now, 1 - jk * 0.85);
      if (gesture.kind !== 'precision' && gesture.kind !== 'resistance') this.drawRainbowAim(g, target.x, target.y, zoom, now, Math.min(1, Math.max(0, (e - MORPH_MS + 60) / 140)));
    } else {
      // la LÍNEA del trazo (se va armando con el dedo): arcoíris de la estrella; se apaga al fallar
      for (const pts of [...gesture.oldStrokes, gesture.points]) this.drawGestureLine(g, pts, gesture.failedAt, zoom, now);
    }
    // la mano que muestra el recorrido: con la figura ya formada y hasta que empiezas a deslizar
    const h = hint as { x: number; y: number; layout: ReturnType<typeof shapeLayout> } | null;
    // (usuario) en el TUTORIAL, sin figura elegida: una mano TOCANDO en cada figura (puede elegir cualquiera)
    const both = this.m.tut.comboLesson() && gesture.selected === null && !gesture.drawing && gesture.failedAt === undefined && !!h && t >= handStartMs(h.layout);
    this.drawGestureTapHands(gesture, both, zoom, now);
    const showHand = !both && !!h && !gesture.drawing && !gesture.completed && gesture.failedAt === undefined && t >= handStartMs(h.layout);
    const at = showHand && h ? handAt(h.layout, h.x, h.y, zoom, t - handStartMs(h.layout)) : null;
    if (at) {
      // la mano sola, sin trazo
      if (!gesture.hand && this.m.textures.exists(GUIDE_HAND.key)) {
        gesture.hand = this.m.add.image(at.x, at.y, GUIDE_HAND.key).setOrigin(GUIDE_HAND.tipX, GUIDE_HAND.tipY).setDepth(GESTURE_DEPTH + 1);
      }
      if (!this.m.textures.exists(GUIDE_HAND.key)) loadGuideHand(this.m);
      gesture.hand?.setPosition(at.x, at.y).setScale((GUIDE_HAND.width * 0.75) / (gesture.hand.width * zoom)).setVisible(true);
    } else gesture.hand?.setVisible(false);
  }

  /**
   * los 4 cuadros con el color de PRECISIÓN (morado): halo,
   * relleno y esquinas tipo visor; el elegido late y su borde se va gastando con el tiempo que queda. La mira, más grande, del mismo color.
   */
  /**
   * (usuario) la mira de TU PRECISIÓN mientras decides (mundo): sin X elegida va y viene entre las X (se para un momento en cada una); con una
   * elegida, tiembla nerviosa sobre ella
   */
  precisionScan(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const pts = gesture.targets.map((t) => this.m.P(t.x, t.y));
    const now = this.m.time.now;
    const zoom = this.m.cameras.main.zoom;
    const jitter = (k: number) => ({ x: (Math.sin(now / 53) * 7 + Math.sin(now / 31) * 4) * k / zoom, y: (Math.cos(now / 47) * 6 + Math.sin(now / 29) * 3) * k / zoom });
    if (gesture.selected !== null && pts[gesture.selected]) {
      const j = jitter(1);
      return new Phaser.Math.Vector2(pts[gesture.selected].x + j.x, pts[gesture.selected].y + j.y);
    }
    const n = pts.length;
    const u = now / PRECISION_SCAN_MS;
    const a = Math.floor(u) % n;
    const b = (a + 1) % n;
    const f = Math.min(1, Math.max(0, ((u % 1) - 0.35) / 0.65)); // se queda en cada X y luego cruza
    const e = f * f * (3 - 2 * f);
    const j = jitter(0.6);
    return new Phaser.Math.Vector2(pts[a].x + (pts[b].x - pts[a].x) * e + j.x, pts[a].y + (pts[b].y - pts[a].y) * e + j.y);
  }
  /** (usuario) una mano por figura que la RECORRE (tutorial, antes de elegir): se ve que puede elegir cualquiera; se ocultan al elegir */
  drawGestureTapHands(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, on: boolean, zoom: number, now: number) {
    if (!on) {
      for (const hd of gesture.tapHands ?? []) hd.setVisible(false);
      return;
    }
    if (!this.m.textures.exists(GUIDE_HAND.key)) return void loadGuideHand(this.m);
    const figs = this.gestureFigs(gesture);
    gesture.tapHands ??= figs.map(() => this.m.add.image(0, 0, GUIDE_HAND.key).setOrigin(GUIDE_HAND.tipX, GUIDE_HAND.tipY).setDepth(GESTURE_DEPTH + 1));
    // (usuario: "la mano solo pulsa, debe hacer la figura") cada mano RECORRE su figura (el deslizamiento), las dos a la vez; entre vueltas se oculta
    const t = now - gesture.createdAt;
    figs.forEach((fg, i) => {
      const hd = gesture.tapHands![i];
      if (!hd) return;
      const at = handAt(fg.layout, fg.cx, fg.cy, zoom, Math.max(0, t - handStartMs(fg.layout)));
      if (!at) return void hd.setVisible(false);
      hd.setPosition(at.x, at.y).setScale((GUIDE_HAND.width * 0.75) / (hd.width * zoom)).setVisible(true);
    });
  }
  drawPrecisionAim(aim: NonNullable<NonNullable<MatchScene['comboPause']>['aim']>, remaining: number, total: number, reticleOnly = false) {
    const g = aim.graphics.clear();
    const col = Object.values(PASSIVES).find((d) => d.id === 'precision')?.color ?? 0xa66bff; // color de PRECISIÓN (characterPassives)
    const light = 0xe3d2ff;
    const dark = 0x1a0d33;
    const zoom = this.m.cameras.main.zoom;
    const pulse = 0.5 + 0.5 * Math.sin(this.m.time.now / 140);
    const left = Math.max(0, Math.min(1, remaining / total));
    const quad = (x: number, y: number, h: number) => [this.m.P(x - h, y - h), this.m.P(x - h, y + h), this.m.P(x + h, y + h), this.m.P(x + h, y - h)];
    // (18-12-2026, usuario: "cuando uso combo con el doble clic no vi la mira del personaje de precisión") TU PRECISIÓN con figura: SÍ sale la mira (sobre
    // la pelota, apuntando de una esquina a otra mientras haces la X); reticleOnly solo quita los 4 cuadros. Antes un return la ocultaba.
    // mientras haces la figura: solo la mira (sobre la pelota), sin los cuadros
    if (!reticleOnly) aim.targets.forEach(({ x, y }, i) => {
      const on = i === aim.selected;
      const size = COMBO.precisionTargetHalfSize * (on ? 1 + 0.08 * pulse : 1);
      // halo
      g.fillStyle(col, on ? 0.22 + 0.12 * pulse : 0.1).fillPoints(quad(x, y, size + 8), true);
      // cuadro
      const c = quad(x, y, size);
      g.fillStyle(col, on ? 0.55 : 0.22).fillPoints(c, true);
      g.lineStyle((on ? 3 : 2) / zoom, on ? light : col, on ? 1 : 0.75).strokePoints(c, true);
      // esquinas de visor (fuera del cuadro)
      const k = quad(x, y, size + 5);
      const arm = 0.32;
      g.lineStyle((on ? 4 : 3) / zoom, dark, 0.9);
      for (let j = 0; j < 4; j++) {
        const p = k[j], n = k[(j + 1) % 4], q = k[(j + 3) % 4];
        g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * arm, p.y + (n.y - p.y) * arm).lineBetween(p.x, p.y, p.x + (q.x - p.x) * arm, p.y + (q.y - p.y) * arm);
      }
      g.lineStyle((on ? 2.5 : 1.5) / zoom, on ? 0xffffff : light, on ? 1 : 0.85);
      for (let j = 0; j < 4; j++) {
        const p = k[j], n = k[(j + 1) % 4], q = k[(j + 3) % 4];
        g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * arm, p.y + (n.y - p.y) * arm).lineBetween(p.x, p.y, p.x + (q.x - p.x) * arm, p.y + (q.y - p.y) * arm);
      }
      // punto central
      const m = this.m.P(x, y);
      g.fillStyle(on ? 0xffffff : light, on ? 1 : 0.7).fillCircle(m.x, m.y, (on ? 3 : 2) / zoom);
      // tiempo que queda: el borde blanco del elegido se gasta (vuelta completa = todo el tiempo)
      if (on && left > 0) {
        const ring = quad(x, y, size + 11);
        let budget = left * 4;
        g.lineStyle(3 / zoom, 0xffffff, 0.95);
        for (let j = 0; j < 4 && budget > 0; j++) {
          const p = ring[j], n = ring[(j + 1) % 4];
          const f = Math.min(1, budget);
          g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * f, p.y + (n.y - p.y) * f);
          budget -= f;
        }
      }
    });
    // mira (más grande, color de la pasiva)
    const { x, y } = aim.cursor;
    // 17 / 7 / 27 -> 24 / 9 / 38
    // (usuario) más grande, que se note que apunta: 24 / 9 / 38 -> 32 / 12 / 50
    const radius = 32 / zoom;
    const gap = 12 / zoom;
    const reach = 50 / zoom;
    const crosshair = (width: number, color: number, alpha = 1) => {
      g.lineStyle(width / zoom, color, alpha).strokeCircle(x, y, radius);
      g.lineBetween(x - reach, y, x - gap, y).lineBetween(x + gap, y, x + reach, y);
      g.lineBetween(x, y - reach, x, y - gap).lineBetween(x, y + gap, x, y + reach);
    };
    // figura completada: la mira del mismo arcoíris que la línea de la figura, brillando
    const rainbow = !!this.m.comboPause?.gesture?.completed;
    const mcol = rainbow ? starHue(this.m.time.now, 0, 0.66) : col;
    g.fillStyle(mcol, (rainbow ? 0.35 : 0.18) + 0.1 * pulse).fillCircle(x, y, radius + (rainbow ? 12 : 6) / zoom);
    crosshair(7, dark, 0.9);
    crosshair(3.5, mcol);
    crosshair(1.4, rainbow ? 0xffffff : light);
    g.fillStyle(0xffffff).fillCircle(x, y, 3 / zoom);
  }
}
