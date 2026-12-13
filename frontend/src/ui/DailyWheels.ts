import Phaser from 'phaser';
import { FONT } from './theme';
import { modeBand, modeShape } from './modeButtons';
import { fitText } from './fitText';
import { GOLD, NAVY, drawWheelFace } from './wheelArt';
import { bakedImage } from './bakeGfx';
import { WHEEL } from '../domain/wheelConfig';
import type { WheelStatus } from '../domain/dailyWheel';
import { msToWheelReset, wheelStatuses } from '../logic/Wheels';
import { onPlayerChange } from '../domain/playerStore';

/**
 * Fila de ruletas pequeñas del menú (encima de JUGAR).
 *   por ganar  a color con vaivén suave (al tocarla dice cuántas victorias faltan)
 *   pendiente  aura dorada y "!" (toca para girar o cobrar)
 *   cobrada    destello al cobrarla y queda deshabilitada (gris) en su sitio
 * Arriba: título y progreso del día.
 */
export interface DailyWheelsOpts {
  /** tocar una ruleta disponible */
  onOpen: (index: number) => void;
  /** aviso breve (bloqueada / ya girada) */
  onToast: (msg: string) => void;
  /** recién llegado del CARGANDO (primera vez en el menú): la cascada espera al fundido (INTRO_DELAY); si no, sale ya */
  fromLoading?: boolean;
  /**
   * (27-11-2026, usuario) TUTORIAL: sin ruletas diarias. La card solo se ve si quedó una ruleta ganada SIN COBRAR (devuelve true si la hay)
   * y muestra solo esa (tocarla llama a onOpen); si no hay ninguna, la card queda invisible.
   */
  tutorialPending?: () => boolean;
}

const MINI_R = 34;
const FEATURED_SCALE = 1.05;
const SECONDARY_SCALE = 0.86;
const PANEL_H = 104;
/** marco de las ruletas (assets/ruleta-frame.webp, el mismo de WheelScene): 900 px de lado y el disco de 336 px de radio */
const FRAME = { key: 'ruleta-frame', size: 900, disc: 336 };

/** ms que se espera antes de que las ruletas aparezcan en cascada al entrar al menú (a los 0 s ya iban por la mitad) */
const INTRO_DELAY = 1000;
/** (10-12-2026, usuario) radio de la medalla de ruleta COMPLETADA (un poco menor que la ruleta con su marco) */
const DONE_R = MINI_R - 4;

/** Medalla de ruleta ya girada: aro azul oscuro, disco verde con brillo y un check blanco. Horneada a textura (no cambia). */
function doneMedal(scene: Phaser.Scene) {
  const R = DONE_R;
  return bakedImage(scene, 'wheel-done-medal', R * 2 + 8, R * 2 + 8, (g) => {
    g.fillStyle(NAVY, 1).fillCircle(0, 0, R + 4);
    g.fillStyle(0x17924f, 1).fillCircle(0, 0, R);
    g.fillStyle(0x2fcf74, 1).fillCircle(0, -R * 0.06, R * 0.86);
    g.fillStyle(0xffffff, 0.18).fillEllipse(-R * 0.18, -R * 0.42, R * 0.9, R * 0.42);
    const check = (w: number, col: number) => {
      g.lineStyle(w, col, 1).beginPath();
      g.moveTo(-R * 0.4, R * 0.02);
      g.lineTo(-R * 0.1, R * 0.32);
      g.lineTo(R * 0.44, -R * 0.3);
      g.strokePath();
    };
    check(R * 0.3, 0x0d5a30); // sombra del check
    check(R * 0.19, 0xffffff);
    g.fillStyle(0xffffff, 1).fillCircle(-R * 0.4, R * 0.02, R * 0.095).fillCircle(-R * 0.1, R * 0.32, R * 0.095).fillCircle(R * 0.44, -R * 0.3, R * 0.095); // puntas redondas
  });
}

export class DailyWheels extends Phaser.GameObjects.Container {
  private slots: Phaser.GameObjects.Container[] = [];
  private status: WheelStatus[] = [];
  private slotPos = new Map<number, number>();
  /** primera vez que se dibujan (al entrar al menú): aparecen en cascada, de a una */
  private intro = true;

  constructor(scene: Phaser.Scene, x: number, y: number, private pw: number, private opts: DailyWheelsOpts) {
    super(scene, x, y);
    scene.add.existing(this);
    this.setDepth(50);
    this.panel();
    this.refresh();
    const off = onPlayerChange(() => this.refresh());
    const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickTimer() });
    this.once('destroy', () => {
      off();
      tick.remove();
    });
  }

  private panel() {
    const h = PANEL_H;
    const w = this.pw;
    const g = this.scene.add.graphics();
    // (08-12-2026, usuario) fondo AZUL NOCHE del menú (antes esmeralda): degradado azul neón → marino, franjas diagonales suaves con la
    // inclinación de la card, brillo arriba, sombra abajo y unos destellos. El título y el borde brillante no cambian
    g.fillStyle(0x050b24, 1).fillPoints(modeShape(w, h, 5), true);
    g.fillGradientStyle(0x3f86ff, 0x2457e0, 0x13308f, 0x0a1a5a, 1).fillPoints(modeShape(w, h), true);
    // (10-12-2026, usuario) sin las franjas diagonales ni los brillos blancos de arriba (se veían como sombras blancas)
    g.fillStyle(0x050d33, 0.38).fillPoints(modeBand(w, h, h * 0.18, h * 0.46, 6, 8), true);
    // destellos pequeños (puntos de luz, como el cielo del estadio)
    for (const [px, py, r] of [[-0.46, -0.22, 1.6], [-0.18, 0.3, 1.2], [0.05, -0.32, 1.4], [0.27, 0.24, 1.2], [0.45, -0.18, 1.6]] as const) {
      g.fillStyle(0xffffff, 0.55).fillCircle(px * w, py * h, r);
      g.fillStyle(0x9cc4ff, 0.25).fillCircle(px * w, py * h, r * 2.6);
    }
    g.lineStyle(3, 0x081440, 1).strokePoints(modeShape(w, h), true, true);
    this.add(g);
    const tagH = 38;
    const ty = -h / 2 - tagH / 2;
    const tagW = Math.min(this.opts.tutorialPending ? 250 : 310, w - 16);
    const tx = -tagW / 2;
    const tagPts = [
      { x: tx + 18, y: ty - tagH / 2 },
      { x: tx + tagW - 18, y: ty - tagH / 2 },
      { x: tx + tagW, y: ty + tagH / 2 },
      { x: tx, y: ty + tagH / 2 },
    ];
    const tag = this.scene.add.graphics();
    tag.fillStyle(0x070912, 1).fillPoints(tagPts, true);
    tag.lineStyle(2, 0x070912, 1).strokePoints(tagPts, true, true);
    this.add(tag);
    const gold = '#ffdc4a';
    const title = this.scene.add.text(tx + tagW / 2, ty, this.opts.tutorialPending ? 'RULETA GANADA' : 'RULETAS DIARIAS', {
      fontFamily: FONT, fontSize: '24px', color: gold, stroke: '#1a1000', strokeThickness: 4,
    }).setOrigin(0.5).setLetterSpacing(0.8).setShadow(0, 3, '#000000', 0, true, true);
    fitText(title, Math.min(250, tagW) - 18, 0.75);
    this.add(title);
    if (this.opts.tutorialPending) return;
    this.animateTitleAndBorder(title, gold);
  }

  private animateTitleAndBorder(title: Phaser.GameObjects.Text, gold: string) {
    const grow = 2;
    const outline = modeShape(this.pw, PANEL_H, grow);
    const right = outline.findIndex((point) => point.x > 0);
    const borderY = -PANEL_H / 2 - grow;
    const handoffX = title.displayWidth / 2 - 8;
    const handoffY = title.y + 6;
    // Sale de la última letra y recorre el contorno en sentido horario hasta la primera.
    const route = new Phaser.Curves.Path(handoffX, handoffY).lineTo(handoffX + 9, borderY);
    for (const point of [...outline.slice(right), ...outline.slice(0, right)]) route.lineTo(point);
    route.lineTo(-handoffX - 9, borderY).lineTo(-handoffX, handoffY);
    const trail = 64 / route.getLength();
    const edge = this.scene.add.graphics();
    this.add(edge);

    const drawEdge = (progress: number) => {
      const start = Math.max(0, progress - trail);
      const previous = route.getPoint(start);
      const point = new Phaser.Math.Vector2();
      const segments = 12;
      for (let i = 1; i <= segments; i++) {
        const distance = Phaser.Math.Linear(start, progress, i / segments);
        route.getPoint(distance, point);
        const light = (1 - (progress - distance) / trail) ** 2;
        edge.lineStyle(5, 0xafffec, light * 0.33).lineBetween(previous.x, previous.y, point.x, point.y);
        edge.lineStyle(2, 0xffffff, light).lineBetween(previous.x, previous.y, point.x, point.y);
        previous.copy(point);
      }
      edge.fillStyle(0xffffff, 1).fillCircle(previous.x, previous.y, 2.5);
    };
    const drawTitle = (progress: number, alpha: number) => {
      // Las dos franjas diagonales quedan recortadas al relleno de las letras.
      const x = Phaser.Math.Linear(-18, title.width - 28, progress);
      const fill = title.context.createLinearGradient(x, 0, x + 56, 18);
      const color = (green: number, blue: number) =>
        `rgb(255, ${Math.round(Phaser.Math.Linear(220, green, alpha))}, ${Math.round(Phaser.Math.Linear(74, blue, alpha))})`;
      const white = color(255, 255);
      fill.addColorStop(0, gold);
      fill.addColorStop(0.15, white);
      fill.addColorStop(0.5, white);
      fill.addColorStop(0.65, gold);
      fill.addColorStop(0.8, color(244, 188));
      fill.addColorStop(1, gold);
      title.setFill(fill);
    };
    const titleMs = 1100;
    const borderMs = 2700;
    const handoffMs = 85;
    const sweep = { elapsed: 0 };
    const shine = this.scene.tweens.add({
      targets: sweep,
      elapsed: titleMs + borderMs,
      duration: titleMs + borderMs,
      repeat: -1,
      onUpdate: () => {
        edge.clear();
        const borderTime = sweep.elapsed - titleMs;
        if (borderTime < 0) {
          drawTitle(Phaser.Math.Easing.Sine.InOut(sweep.elapsed / titleMs), 1);
          return;
        }
        drawEdge(borderTime / borderMs);
        if (borderTime < handoffMs) drawTitle(1, 1 - borderTime / handoffMs);
        else if (borderTime > borderMs - handoffMs) drawTitle(0, 1 - (borderMs - borderTime) / handoffMs);
        else if (title.style.color !== gold) title.setFill(gold);
      },
    });
    title.once('destroy', () => shine.stop());
  }

  /** Redibuja según el estado guardado (también al girar/cobrar). */
  refresh() {
    if (this.opts.tutorialPending) {
      // TUTORIAL: solo la ruleta ganada sin cobrar (o nada: card invisible)
      const has = this.opts.tutorialPending();
      this.setVisible(has);
      if (!has || this.slots.length) return;
      const x = this.firstWheelX() + this.step() / 2;
      this.status = ['ready'];
      const c = this.mini(x, 4, 0, 'ready', true);
      this.slots.push(c);
      return;
    }
    const st = wheelStatuses();
    if (this.status.length && st.join() === this.status.join()) return;
    const prev = this.status;
    const prevPos = this.slotPos;
    this.status = st;
    this.slots.forEach((s) => s.destroy());
    this.slots = [];
    this.slotPos = new Map();
    // Las ya cobradas quedan deshabilitadas en su sitio.
    const step = this.step();
    const x0 = this.firstWheelX() + step / 2;
    // La próxima por desbloquear es la destacada; con todas desbloqueadas, destaca la primera pendiente.
    const nextLocked = st.indexOf('locked');
    const sel = nextLocked >= 0 ? nextLocked : st.findIndex((s) => s === 'ready' || s === 'spun');
    st.forEach((s, i) => {
      const x = x0 + i * step;
      this.slotPos.set(i, x);
      const c = this.mini(x, 4, i, s, i === sel);
      this.slots.push(c);
      // al entrar al menú: aparecen en cascada (de a una, de izquierda a derecha) con un pequeño rebote
      if (this.intro) {
        const alpha = c.alpha;
        const scale = c.scaleX;
        c.setScale(0).setAlpha(0);
        // la espera larga solo al llegar del CARGANDO (fundido); al volver de otra pantalla, la cascada sale enseguida
        const d0 = (this.opts.fromLoading ? INTRO_DELAY + 220 : 80) + i * 150;
        this.scene.tweens.add({ targets: c, scale, duration: 360, delay: d0, ease: 'Back.easeOut', easeParams: [2.2] });
        this.scene.tweens.add({ targets: c, alpha, duration: 200, delay: d0 });
      }
    });
    if (sel >= 0) this.bringToTop(this.slots[sel]);
    this.intro = false;
    // la recién cobrada se "abre" y se desvanece donde estaba
    st.forEach((s, i) => {
      if (s !== 'done' || !prev[i] || prev[i] === 'done') return;
      this.vanish(prevPos.get(i) ?? 0);
      // (10-12-2026, usuario) y aparece su check con un rebote
      const c = this.slots[i];
      const scale = c.scaleX;
      c.setScale(0);
      this.scene.tweens.add({ targets: c, scale, duration: 380, delay: 160, ease: 'Back.easeOut', easeParams: [2.4] });
    });
    this.tickTimer();
  }

  /** Separación entre las ruletas que ocupan la card. */
  private step() {
    const n = WHEEL.perDay;
    return (this.pw - (PANEL_H * 0.22 + 12) * 2) / n;
  }

  private firstWheelX() {
    return -this.pw / 2 + PANEL_H * 0.22 + 12;
  }

  /** Efecto de "abierta": destello y anillo que se expande en la posición de la ruleta cobrada. */
  private vanish(x: number) {
    const ring = this.scene.add.circle(x, 4, this.scene.textures.exists(FRAME.key) ? MINI_R + 11 : MINI_R + 4, 0xffffff, 0).setStrokeStyle(5, GOLD, 1).setBlendMode(Phaser.BlendModes.ADD);
    const core = this.scene.add.circle(x, 4, MINI_R, 0xfff1b8, 0.8).setBlendMode(Phaser.BlendModes.ADD);
    this.add([ring, core]);
    this.scene.tweens.add({ targets: ring, scale: 1.9, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    this.scene.tweens.add({ targets: core, scale: 0.2, alpha: 0, duration: 420, ease: 'Back.easeIn', onComplete: () => core.destroy() });
  }

  private tickTimer() {
    if (this.opts.tutorialPending) return;
    const ms = msToWheelReset();
    // ciclo nuevo mientras se mira el menú
    if (ms < 1500) this.scene.time.delayedCall(1600, () => this.refresh());
  }

  private edgeShine(radius: number, color: number, strength: number) {
    const shine = this.scene.add.graphics();
    const arc = (start: number, end: number) =>
      shine.beginPath().arc(0, 0, radius, Phaser.Math.DegToRad(start), Phaser.Math.DegToRad(end)).strokePath();
    shine.lineStyle(2, color, strength * 0.55);
    shine.strokeCircle(0, 0, radius);
    shine.lineStyle(5, color, strength * 0.32);
    arc(205, 264);
    arc(25, 68);
    shine.lineStyle(1.8, 0xfff7e7, strength);
    arc(215, 251);
    arc(34, 56);
    return shine;
  }

  private mini(x: number, y: number, i: number, s: WheelStatus, selected = false) {
    const scale = selected ? FEATURED_SCALE : SECONDARY_SCALE;
    const alpha = selected ? 1 : s === 'done' ? 0.68 : 0.82;
    const c = this.scene.add.container(x, y).setScale(scale).setAlpha(alpha);
    this.add(c);
    if (s === 'done') {
      // (10-12-2026, usuario) ya girada: en vez de la ruleta, una medalla verde con un check (COMPLETADA)
      c.setAlpha(1);
      c.add(doneMedal(this.scene));
      c.setSize(DONE_R * 2 + 8, DONE_R * 2 + 8).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => {
        this.scene.tweens.killTweensOf(c);
        this.scene.tweens.add({ targets: c, scale: { from: scale * 0.9, to: scale }, duration: 220, ease: 'Back.easeOut' });
        this.opts.onToast('Ya giraste esta ruleta. ¡Vuelve mañana!');
      });
      c.once('destroy', () => this.scene.tweens.killTweensOf(c));
      return c;
    }
    const ready = s === 'ready' || s === 'spun';
    // La siguiente por desbloquear (tras ganar una partida) también debe destacar como objetivo.
    if (selected && s === 'locked') {
      const halo = this.scene.add.circle(0, 0, MINI_R + 17, GOLD, 0.16).setBlendMode(Phaser.BlendModes.ADD);
      const ring = this.scene.add.circle(0, 0, MINI_R + 11, 0xfff0a0, 0).setStrokeStyle(3, GOLD, 0.72).setBlendMode(Phaser.BlendModes.ADD);
      c.add([halo, ring]);
      this.scene.tweens.add({ targets: halo, alpha: { from: 0.1, to: 0.3 }, scale: { from: 0.94, to: 1.08 }, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.scene.tweens.add({ targets: ring, alpha: { from: 0.35, to: 0.9 }, scale: { from: 0.98, to: 1.06 }, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      c.once('destroy', () => this.scene.tweens.killTweensOf([halo, ring]));
    }
    // (21-11-2026, usuario) con ruleta-frame.webp: aro metálico con luces, indicador dorado y centro; si no cargó, el dibujo de siempre
    const framed = this.scene.textures.exists(FRAME.key);
    if (ready) {
      const aura = this.scene.add.circle(0, 0, framed ? MINI_R + 13 : MINI_R + 8, GOLD, selected ? 0.27 : 0.12).setBlendMode(Phaser.BlendModes.ADD);
      c.add(aura);
    }
    if (!framed) {
      const rim = this.scene.add.graphics();
      rim.fillStyle(NAVY, 1).fillCircle(0, 0, MINI_R + 5);
      rim.fillStyle(GOLD, 1).fillCircle(0, 0, MINI_R + 2.5);
      c.add(rim);
    }
    const face = this.scene.add.graphics();
    drawWheelFace(face, MINI_R, false);
    c.add(face);
    if (framed) {
      // el marco va ENCIMA del disco (que gira por debajo): trae el aro, el indicador y el centro
      const d = (FRAME.size * MINI_R) / FRAME.disc;
      c.add(this.scene.add.image(0, 0, FRAME.key).setDisplaySize(d, d));
    } else {
      const hub = this.scene.add.graphics();
      hub.fillStyle(NAVY, 1).fillCircle(0, 0, 8);
      hub.fillStyle(GOLD, 1).fillCircle(0, 0, 5.5);
      c.add(hub);
      // indicador
      const ptr = this.scene.add.graphics();
      ptr.fillStyle(NAVY, 1).fillTriangle(-7, -MINI_R - 9, 7, -MINI_R - 9, 0, -MINI_R + 4);
      ptr.fillStyle(0xff3b4f, 1).fillTriangle(-4.5, -MINI_R - 7, 4.5, -MINI_R - 7, 0, -MINI_R + 1);
      c.add(ptr);
    }

    if (s === 'locked') {
      // por ganar: a color, sin candado; solo la que viene (la seleccionada) se mueve (vaivén suave); las demás, quietas
      face.setAngle(i * 23);
      if (selected) this.scene.tweens.add({ targets: face, angle: face.angle + 14, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const edgeColor = ready ? GOLD : selected ? 0x7ff0ff : 0x94bfef;
    const shine = this.edgeShine(framed ? MINI_R + 7 : MINI_R + 3.5, edgeColor, selected ? 0.92 : 0.54);
    c.add(shine);
    if (selected) {
      this.scene.tweens.add({ targets: shine, alpha: { from: 0.66, to: 1 }, duration: 1050, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (ready) {
      const badge = this.scene.add.container(framed ? MINI_R + 5 : MINI_R - 2, framed ? -MINI_R + 1 : -MINI_R + 4);
      const bg = this.scene.add.graphics();
      bg.fillStyle(NAVY, 1).fillCircle(0, 0, 12.5);
      bg.fillStyle(0xff3b4f, 1).fillCircle(0, 0, 10);
      badge.add(bg);
      badge.add(this.scene.add.text(0, 0, '!', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5));
      c.add(badge);
    }

    c.setSize(MINI_R * 2 + (framed ? 28 : 16), MINI_R * 2 + (framed ? 28 : 16)).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      this.scene.tweens.killTweensOf(c);
      c.setAlpha(alpha);
      this.scene.tweens.add({ targets: c, scale: { from: scale * 0.9, to: scale }, duration: 220, ease: 'Back.easeOut' });
      if (ready) this.opts.onOpen(i);
      else {
        const need = i + 1 - this.status.filter((x) => x !== 'locked').length;
        this.opts.onToast(need === 1 ? '¡Gana 1 partida para girarla!' : `¡Gana ${need} partidas hoy para girarla!`);
      }
    });
    c.once('destroy', () => this.scene.tweens.killTweensOf([c, face, shine]));
    return c;
  }
}
