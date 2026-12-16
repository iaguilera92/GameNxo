/**
 * TEMA: pantalla dividida de TU COMBO con figura (paso 8, cambio 949): la segunda cámara, la línea arcoíris con su brillo y chispas
 *       (startComboSplit, tickComboSplit, endComboSplit). Movido tal cual desde MatchScene.ts.
 * NO HACE: la pausa (ComboCtl.ts), la figura y su juicio (ComboGesture.ts), el COMBO del rival (RemoteComboCtl.ts).
 * ESTADO PROPIO (private): ninguno; lo de la pantalla dividida vive en m.comboPause.split (se borra con la pausa).
 * ESCRIBE COMPARTIDO: m.comboPause.split, la cámara principal (zoom / centro) mientras dura.
 * LEE: m.comboPause, m.player, m.cameras.
 * ETAPA del cuadro: dentro de pausaCombo (tickComboPause -> tickComboSplit). CICLO: con cada pausa del COMBO (endComboSplit al terminar).
 * CASOS: usuario ✔ · rival bot — · rival online —.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X } from '../../../config';
import { COMBO } from '../../../logic/Combo';
import { PASSIVES } from '../../../domain/characterPassives';
import { spritesIn } from '../../../fx/SmashCinematic';
import { addWorldCamera, setMainHide } from '../../../view/uiCamera';
import { bakedImage } from '../../../ui/bakeGfx';
import { clamp, COMBO_SPLIT, starHue } from '../constants';

export class ComboSplit {
  constructor(private readonly m: MatchScene) {}

  /**
   * (cambio 949, usuario) TU COMBO con figura: la pantalla se DIVIDE con una línea horizontal. Arriba (COMBO_SPLIT.topFrac del alto visible
   * real) la cámara principal: la mitad RIVAL de la cancha con las figuras encima, más grandes (cambio 950: todas las pasivas, como PRECISIÓN;
   * solo RESISTENCIA, cuyo aro va sobre tu escudo, lleva el fondo oscuro con degradado de su color). Abajo, una 2.ª cámara sobre tu personaje de cuerpo entero,
   * con su animación del COMBO y los efectos de su pasiva (comboPauseFx); no dibuja la interfaz ni lo del panel de arriba, y tapa la parte de
   * abajo de la principal (que sigue con toda la pantalla: al salir, el panel se funde y debajo queda la vista normal). Solo se ve así: el dedo
   * sigue pasando por getWorldPoint de la cámara principal, con las figuras donde se ven, y la lógica y los tiempos son los de siempre.
   */
  startComboSplit(pause: NonNullable<MatchScene['comboPause']>) {
    const gesture = pause.gesture;
    if (!gesture || pause.split) return;
    const cam = this.m.cameras.main;
    pause.cam ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom: cam.zoom, toX: cam.scrollX, toY: cam.scrollY };
    const c = pause.cam;
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const topH = H * COMBO_SPLIT.topFrac;
    const tutorial = this.m.tut.comboLesson();
    const figK = tutorial ? COMBO_SPLIT.figKTutorial : COMBO_SPLIT.figK;
    const color = Object.values(PASSIVES).find((d) => d.id === gesture.kind)?.color ?? 0xffd23f;
    // encuadre del panel de arriba: los centros de las figuras (mundo) y su tamaño en pantalla (px, ya agrandado)
    const figs = this.m.comboGestureCtl.gestureFigs(gesture);
    let ex = 0;
    let ey = 0;
    for (const f of figs) for (const d of f.layout.dots) {
      ex = Math.max(ex, Math.abs(d.x) + f.layout.r);
      ey = Math.max(ey, Math.abs(d.y) + f.layout.r);
    }
    ex *= figK;
    ey *= figK;
    const pts = figs.map((f) => ({ x: f.cx, y: f.cy }));
    // (14-12-2026, usuario: "donde van las figuras no tiene fondo: debe salir la cancha del rival") TODAS las pasivas (menos RESISTENCIA, cuyo
    // aro va sobre tu escudo) muestran arriba la mitad RIVAL de la cancha con las figuras encima, como PRECISIÓN; sin el fondo oscuro
    const courtView = gesture.kind !== 'resistance';
    if (courtView) {
      // la mini vista: toda la mitad rival (las figuras van sobre ella)
      const far = NET_X + (COURT.right - NET_X) * (this.m.player.dir > 0 ? 1 : -1);
      // (14-12-2026, usuario: "la cancha del rival sigue lejos, que se vea más encima") solo las esquinas del FONDO rival (antes también las
      // de la red): el encuadre se ciñe a las figuras y al fondo y la cámara se acerca más
      for (const [x, y] of [[far, COURT.top], [far, COURT.bottom]] as const) pts.push(this.m.P(x, y));
    }
    const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
    const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
    const padX = 30;
    const padTop = tutorial ? 160 : 44; // el tutorial pone arriba su título
    const padBot = 34;
    const availW = Math.max(40, W - 2 * padX - 2 * ex);
    const availH = Math.max(40, topH - padTop - padBot - 2 * ey);
    let zoom = Math.min(maxX - minX > 1 ? availW / (maxX - minX) : Infinity, maxY - minY > 1 ? availH / (maxY - minY) : Infinity);
    let cx = (minX + maxX) / 2;
    let cy = (minY + maxY) / 2;
    if (gesture.kind === 'resistance') {
      // el aro va sobre el escudo (mundo): que ocupe ~2/3 del panel; centrado en el escudo o, si aún no está, en el cuerpo
      const sh = pause.fx?.shield ?? (this.m.resistAura ? { cx: this.m.resistAura.bubble.x, cy: this.m.resistAura.bubble.y, r: this.m.resistAura.r } : null);
      const head = this.m.headPos(this.m.player);
      const feet = this.m.P(this.m.player.x, this.m.player.y);
      const R = sh?.r ?? Math.max(60, (feet.y - head.y) * 0.7);
      zoom = (0.34 * Math.min(W - 2 * padX, topH - padTop - padBot)) / R;
      cx = sh?.cx ?? feet.x;
      cy = sh?.cy ?? (feet.y + head.y) / 2;
    }
    if (!Number.isFinite(zoom)) zoom = c.zoom * 1.4;
    if (courtView) zoom *= COMBO_SPLIT.topCloser; // (14-12-2026) un poco más cerca todavía
    zoom = clamp(zoom, c.zoom * 0.6, c.zoom * COMBO_SPLIT.topZoomMax);
    // (14-12-2026, usuario: "la figura de la izquierda queda un poco fuera") que las figuras ENTREN siempre a lo ancho (con su tamaño)
    if (gesture.kind !== 'resistance' && figs.length) {
      const far2 = Math.max(...figs.map((f) => Math.abs(f.cx - cx)));
      if (far2 > 1) zoom = Math.min(zoom, Math.max(c.zoom * 0.6, (W / 2 - padX - ex) / far2));
    }
    // la cámara principal sigue con TODA la pantalla (el panel de abajo la tapa): su centro se baja para que el bloque de figuras quede al
    // medio del espacio libre del panel de arriba (entre el título, si hay, y la línea)
    cy += (H / 2 - (padTop + topH - padBot) / 2) / zoom;
    // panel de abajo: 2.ª cámara (de mundo, se dibuja antes de la de interfaz), opaca: tapa la parte de abajo de la principal. Entra y sale
    // fundiéndose (alfa), así al salir aparece debajo la vista normal
    const cam2 = this.m.cameras.add(0, Math.round(topH), W, H - Math.round(topH), false, 'combo-split');
    cam2.setAlpha(0).setVisible(false);
    let bg: Phaser.GameObjects.Image | undefined;
    // con la cancha a la vista, el oscurecido de la pausa más suave (0,62 la dejaba casi negra en el panel)
    if (courtView) pause.dim.setFillStyle(0x020817, 0.36);
    if (!courtView) {
      // fondo oscuro con un degradado suave del color de la pasiva (horneado: un Graphics fijo no se deja por cuadro)
      const key = `combo-split-bg-${color.toString(16)}`;
      const base = 0x04070f;
      const mix = (a: number, b: number, k: number) => {
        const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
        return (ch(16) << 16) | (ch(8) << 8) | ch(0);
      };
      bg = bakedImage(this.m, key, 64, 256, (g) => {
        for (let i = 0; i < 32; i++) {
          const k = i / 31;
          g.fillStyle(mix(base, color, 0.08 + 0.3 * k * k), 1).fillRect(-32, -128 + i * 8, 64, 9);
        }
      }, 1).setDepth(COMBO_SPLIT.bgDepth).setAlpha(0);
    }
    // la LÍNEA (interfaz: sin zoom): borde oscuro, brillo del color (ADD), núcleo y el destello que la recorre
    const ADD = Phaser.BlendModes.ADD;
    // (14-12-2026, usuario: "la línea más bonita, con el brillo del COMBO, que se note que partimos la cámara") borde oscuro, brillo del color
    // de la pasiva y, encima, tramos con el ARCOÍRIS que corre de la estrella del COMBO (brillo ancho y núcleo), un hilo blanco, un brillo que la
    // recorre una y otra vez y chispas que saltan de ella (tickComboSplit)
    const line = [
      this.m.add.rectangle(W / 2, H, W, 16, 0x000000, 0.85),
      this.m.add.rectangle(W / 2, H, W, 40, color, 0.22).setBlendMode(ADD),
      this.m.add.rectangle(W / 2, H, W, 2, 0xffffff, 0.95).setBlendMode(ADD),
    ];
    for (const r of line) r.setScrollFactor(0).setDepth(6075).setScale(0, 1);
    const NSEG = 24;
    const segW = W / NSEG;
    const segs = Array.from({ length: NSEG }, (_, i) => ({
      glow: this.m.add.rectangle(segW * (i + 0.5), H, segW + 1, 22, 0xffffff, 0.45).setBlendMode(ADD).setScrollFactor(0).setDepth(6075.1),
      core: this.m.add.rectangle(segW * (i + 0.5), H, segW + 1, 6, 0xffffff, 1).setBlendMode(ADD).setScrollFactor(0).setDepth(6075.2),
    }));
    const flash = this.m.add.ellipse(0, H, 170, 38, 0xffffff, 0.95).setBlendMode(ADD).setScrollFactor(0).setDepth(6076);
    const shine = this.m.add.ellipse(0, H, 120, 20, 0xffffff, 0.8).setBlendMode(ADD).setScrollFactor(0).setDepth(6076).setVisible(false);
    // (14-12-2026, usuario) mientras dura: sin emotes, botones, joystick ni marcador; se van y vuelven SUAVE (endComboSplit)
    this.m.apocHideUi(true, COMBO_SPLIT.uiFadeMs);
    // la 2.ª cámara no dibuja lo del panel de arriba: fondo, figuras, manos y la mira
    const unregister = addWorldCamera(this.m, cam2, (o) => o === bg || o === gesture.graphics || o === gesture.hand || !!gesture.tapHands?.includes(o as Phaser.GameObjects.Image) || o === pause.aim?.graphics);
    pause.split = { figK, zoom, cx, cy, cam2, unregister, bg, line, flash, segs, shine, nextSpark: 0 };
    // (14-12-2026, usuario: "en la pantalla de arriba sale el personaje") arriba solo la cancha rival y las figuras: la cámara principal no
    // dibuja a tu personaje ni lo que va pegado a él (brillo de estrella, aura, escudo, estelas: marcados 'starOf'); abajo sí se ve
    const me = this.m.player.ch;
    setMainHide(this.m, (o) => o === me || (o as Phaser.GameObjects.GameObject & { data?: Phaser.Data.DataManager | null }).data?.values?.starOf === me);
    // el título del tutorial ya salió (createComboGesture): arriba del panel
    if (this.m.comboGestureTitle?.active) this.m.comboGestureTitle.setY(COMBO_SPLIT.titleY(H) - 28);
    this.m.comboGestureSub?.setY(COMBO_SPLIT.titleY(H) + 26);
    this.tickComboSplit(pause, pause.remaining);
  }

  /** (cambio 949) un cuadro de la pantalla dividida: entra con la línea (lineMs) y sale en COMBO.gestureZoomTransitionMs (la línea se recoge al centro) */
  tickComboSplit(pause: NonNullable<MatchScene['comboPause']>, remaining: number) {
    const sp = pause.split;
    const c = pause.cam;
    if (!sp || !c) return;
    const cam = this.m.cameras.main;
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const T = COMBO.gestureZoomTransitionMs;
    const L = COMBO_SPLIT.lineMs;
    const sm = (v: number) => {
      const u = clamp(v, 0, 1);
      return u * u * (3 - 2 * u);
    };
    const el = pause.total - pause.remaining;
    const left = Math.max(0, remaining);
    // (14-12-2026, usuario) ENTRADA: la línea crece de DERECHA a IZQUIERDA mientras las DOS mitades se acercan (la de arriba a las figuras, la de
    // abajo a tu personaje) con la misma transición; SALIDA: las dos se alejan a la vez y la línea se recoge al centro, así al terminar la
    // pantalla ya está normal. Las dos usan COMBO.gestureZoomTransitionMs
    // (14-12-2026, usuario) SALIDA: las dos mitades vuelven al DOBLE de rápido (en la 1.ª mitad de la salida) y recién con el zoom completo se
    // recoge la línea (en la 2.ª mitad, LO)
    const LO = T / 2;
    const kIn = sm(el / T);
    const kOut = sm((left - LO) / (T - LO));
    const k = Math.min(kIn, kOut);
    void L;
    const vh = Math.round(H * COMBO_SPLIT.topFrac); // alto visible real (EXPAND: scale.height)
    // arriba: la cámara principal (toda la pantalla; el centro pasa del de antes al de las figuras)
    const z = c.zoom + (sp.zoom - c.zoom) * k;
    const x0 = c.x + W / 2;
    const y0 = c.y + H / 2;
    const mx = x0 + (sp.cx - x0) * k;
    const my = y0 + (sp.cy - y0) * k;
    cam.setZoom(z).centerOn(mx, my);
    sp.bg?.setPosition(mx, my).setDisplaySize(W / z + 8, H / z + 8).setAlpha(k);
    // abajo: empieza mostrando LO MISMO que la principal en esa franja (sin corte) y se acerca a tu personaje, de cuerpo entero y centrado
    const bh = H - vh;
    const a = pause.actor;
    const feet = this.m.P(a.x, a.y);
    const head = this.m.headPos(a);
    const body = Math.max(80, feet.y - head.y);
    const z2 = Math.min(c.zoom * COMBO_SPLIT.botZoomK, (bh * 0.7) / (body * 1.3));
    const by0 = y0 + (vh + bh / 2 - H / 2) / c.zoom; // centro (mundo) de esa franja con la cámara de antes
    // (14-12-2026, usuario: "en AGILIDAD el zoom no sigue bien al personaje") se sigue lo que SE VE del personaje (sus sprites: la estirada o el
    // salto lo mueven sin cambiar su x / y), suavizado para que no salte
    let tx = feet.x;
    let bty = (feet.y + head.y) / 2 - body * 0.06;
    const vis = spritesIn(a.ch).filter((o) => o.visible && o.frame);
    if (vis.length) {
      const bb = vis[0].getBounds();
      for (let i = 1; i < vis.length; i++) Phaser.Geom.Rectangle.Union(bb, vis[i].getBounds(), bb);
      if (bb.width > 4 && bb.height > 4) {
        tx = bb.centerX;
        bty = bb.centerY;
      }
    }
    sp.follow ??= { x: tx, y: bty };
    sp.follow.x += (tx - sp.follow.x) * 0.6;
    sp.follow.y += (bty - sp.follow.y) * 0.6;
    sp.cam2.setViewport(0, vh, W, bh).setVisible(true).setAlpha(1);
    sp.cam2.backgroundColor.setTo(3, 6, 15, 255);
    sp.cam2.transparent = false;
    // (14-12-2026, usuario: "en AGILIDAD la mitad de abajo no está centrada, se queda atrás") centrada en el personaje DESDE EL PRINCIPIO
    // (solo el zoom hace la transición), así su movimiento no se sale de cuadro
    void by0;
    sp.cam2.setZoom(c.zoom + (z2 - c.zoom) * k).centerOn(sp.follow.x, sp.follow.y);
    // la línea: entra de DERECHA a IZQUIERDA (con su destello en la punta) y al salir se recoge hacia el centro
    const sweep = kIn;
    // (14-12-2026, usuario) la línea no se recoge hasta los ÚLTIMOS 0,5 s (COMBO_SPLIT.lineOutMs) antes de que la pantalla quede normal
    const shut = left < LO ? 1 - sm(left / LO) : 0;
    const len = W * sweep * (1 - shut);
    const lx = shut > 0 ? W / 2 : W - len / 2;    const now = this.m.time.now;
    const pulse = 0.85 + 0.15 * Math.sin(now / 90);
    sp.line.forEach((r, i) => r.setPosition(lx, vh).setScale(len / Math.max(1, r.width), 1).setAlpha(i === 1 ? 0.28 * pulse : i === 0 ? 0.85 : 0.95).setVisible(len > 1));
    // tramos con el arcoíris de la estrella (corre a lo largo de la línea); solo los que caen dentro de lo que ya está dibujado
    const lx0 = lx - len / 2;
    const lx1 = lx + len / 2;
    sp.segs.forEach(({ glow, core }, i) => {
      const on = len > 1 && glow.x >= lx0 - glow.width / 2 && glow.x <= lx1 + glow.width / 2;
      glow.setY(vh).setVisible(on).setFillStyle(starHue(now, i * 6, 0.6), 0.42 * pulse);
      core.setY(vh).setVisible(on).setFillStyle(starHue(now, i * 6 + 3, 0.72), 1);
    });
    // el brillo blanco que la recorre (una pasada cada 1,1 s) cuando ya está entera
    const full = len >= W - 1 && shut === 0;
    sp.shine.setVisible(full).setPosition(((now % 1100) / 1100) * (W + 240) - 120, vh).setAlpha(0.75 * pulse);
    // chispas de colores que saltan de la línea
    if (full && now >= sp.nextSpark) {
      sp.nextSpark = now + 55;
      const sx2 = Math.random() * W;
      const st = this.m.add.star(sx2, vh, 4, 2, 6, starHue(now, Math.random() * 60, 0.75), 1).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0).setDepth(6077);
      this.m.tweens.add({ targets: st, y: vh + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 26), x: sx2 + (Math.random() - 0.5) * 30, angle: 180, alpha: 0, scale: 0.4, duration: 420 + Math.random() * 260, onComplete: () => st.destroy() });
    }
    const fa = el < T * 1.15 ? 1 - Math.max(0, el - T) / (T * 0.15) : 0;
    sp.flash.setPosition(Math.max(0, W - W * sweep), vh).setAlpha(0.95 * fa).setVisible(fa > 0);
  }

  /** (cambio 949) quita la pantalla dividida (clearComboPause devuelve luego el zoom y la posición de la cámara principal) */
  endComboSplit(pause: NonNullable<MatchScene['comboPause']>) {
    const sp = pause.split;
    if (!sp) return;
    pause.split = undefined;
    sp.unregister();
    setMainHide(this.m, null); // (14-12-2026) la cámara principal vuelve a dibujar a tu personaje
    this.m.cameras.remove(sp.cam2);
    sp.bg?.destroy();
    for (const r of sp.line) r.destroy();
    for (const q of sp.segs) {
      q.glow.destroy();
      q.core.destroy();
    }
    sp.shine.destroy();
    sp.flash.destroy();
    this.m.apocHideUi(false, COMBO_SPLIT.uiFadeMs); // (14-12-2026) vuelven SUAVE emotes, botones, joystick y marcador
  }
}
