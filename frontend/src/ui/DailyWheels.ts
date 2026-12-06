import Phaser from 'phaser';
import { FONT } from './theme';
import { modeBand, modeShape } from './modeButtons';
import { fitText } from './fitText';
import { GOLD, NAVY, drawWheelFace } from './wheelArt';
import { WHEEL } from '../domain/wheelConfig';
import type { WheelStatus } from '../domain/dailyWheel';
import { msToWheelReset, wheelStatuses } from '../logic/Wheels';
import { getPlayer, onPlayerChange } from '../domain/playerStore';
import { isDevMode } from '../domain/devMode';
import { MAX_LEVEL } from '../config';

/**
 * Fila de 4 ruletas pequeñas del menú (encima de JUGAR).
 *   por ganar  a color con vaivén suave (se ve activa; al tocarla dice cuántas partidas faltan)
 *   disponible girando, aura dorada, rebote y "!" (toca para girar)
 *   cobrada    destello al cobrarla y queda deshabilitada (gris) en su sitio
 * Arriba: título, progreso del día y cuenta atrás al reinicio (23:59 Chile).
 */
export interface DailyWheelsOpts {
  /** tocar una ruleta disponible */
  onOpen: (index: number) => void;
  /** aviso breve (bloqueada / ya girada) */
  onToast: (msg: string) => void;
  /** recién llegado del CARGANDO (primera vez en el menú): la cascada espera al fundido (INTRO_DELAY); si no, sale ya */
  fromLoading?: boolean;
  /** RULETA TEST (solo desarrollo, como el DÍA TEST del premio diario): 5.ª ruleta celeste al final de la fila */
  onTest?: () => void;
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

export class DailyWheels extends Phaser.GameObjects.Container {
  private slots: Phaser.GameObjects.Container[] = [];
  private status: WheelStatus[] = [];
  private slotPos = new Map<number, number>();
  private info!: Phaser.GameObjects.Text;
  private timer!: Phaser.GameObjects.Text;
  /** primera vez que se dibujan (al entrar al menú): aparecen en cascada, de a una */
  private intro = true;

  constructor(scene: Phaser.Scene, x: number, y: number, private pw: number, private opts: DailyWheelsOpts) {
    super(scene, x, y);
    scene.add.existing(this);
    this.setDepth(50);
    this.panel();
    this.refresh();
    if (this.showTest()) this.testWheel();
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
    const k = h * 0.22; // inclinación de la forma de JUGAR
    // misma forma inclinada que JUGAR / 2v2: sombra azul, contorno marino, cuerpo oscuro y brillo
    const g = this.scene.add.graphics();
    const off = (pts: Phaser.Math.Vector2[], dx: number, dy: number) => pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    g.fillStyle(0x1f6bff, 0.55).fillPoints(off(modeShape(w, h, 4), 6, 9), true);
    g.fillStyle(NAVY, 1).fillPoints(modeShape(w, h, 5), true);
    g.fillStyle(0x0b1733, 0.97).fillPoints(modeShape(w, h), true);
    g.fillStyle(0x1b2d5c, 0.55).fillPoints(modeBand(w, h, -h * 0.44, -h * 0.02, 6, 9), true);
    g.fillStyle(0xffffff, 0.06).fillPoints(modeBand(w, h, -h * 0.4, -h * 0.3, Math.max(14, w * 0.05), 4), true);
    g.lineStyle(2.5, 0x3a7bff, 0.95).strokePoints(modeShape(w, h), true, true);
    this.add(g);
    const ty = -h / 2 - 2;
    const tx = -w / 2 + k + 6;
    const tag = this.scene.add.graphics();
    tag.fillStyle(NAVY, 1).fillRoundedRect(tx, ty - 15, 196, 30, 15);
    tag.lineStyle(2, GOLD, 1).strokeRoundedRect(tx, ty - 15, 196, 30, 15);
    this.add(tag);
    this.add(this.scene.add.text(tx + 98, ty, this.opts.tutorialPending ? 'RULETA GANADA' : 'RULETAS DIARIAS', { fontFamily: FONT, fontSize: '17px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1));
    this.info = this.scene.add.text(w / 2 - 22, -h / 2 + 24, '', { fontFamily: FONT, fontSize: '18px', color: '#cfe0ff' }).setOrigin(1, 0.5);
    this.timer = this.scene.add.text(w / 2 - k - 16, h / 2 - 20, '', { fontFamily: FONT, fontSize: '14px', color: '#7f93bf' }).setOrigin(1, 0.5);
    this.add([this.info, this.timer]);
  }

  /** Redibuja según el estado guardado (también al girar/cobrar). */
  refresh() {
    if (this.opts.tutorialPending) {
      // TUTORIAL: solo la ruleta ganada sin cobrar (o nada: card invisible)
      const has = this.opts.tutorialPending();
      this.setVisible(has);
      this.timer.setVisible(false);
      if (!has || this.slots.length) return;
      const x = -this.pw / 2 + PANEL_H * 0.22 + 12 + this.step() / 2;
      this.status = ['ready'];
      const c = this.mini(x, 4, 0, 'ready', true);
      this.slots.push(c);
      this.info.setText('¡1 PARA GIRAR!').setColor('#ffd23f');
      fitText(this.info, 150);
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
    // siempre las 4 en su sitio; las ya cobradas quedan deshabilitadas (no se pierde el espacio)
    const step = this.step();
    const x0 = -this.pw / 2 + PANEL_H * 0.22 + 12 + step / 2;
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
      if (s === 'done' && prev[i] && prev[i] !== 'done') this.vanish(prevPos.get(i) ?? 0);
    });
    const ready = st.filter((x) => x === 'ready' || x === 'spun').length;
    const left = st.filter((x) => x === 'locked').length;
    this.info.setText(ready ? `¡${ready} PARA GIRAR!` : left ? 'JUEGA Y GIRA' : '¡VUELVE MAÑANA!').setColor(ready ? '#ffd23f' : '#cfe0ff');
    fitText(this.info, 150);
    this.tickTimer();
  }

  /** RULETA TEST: solo en desarrollo y (26-11-2026, usuario) nunca en el tutorial (nivel < 20 sin modo desarrollo) */
  private showTest() {
    return import.meta.env.DEV && !!this.opts.onTest && (isDevMode() || getPlayer().level >= MAX_LEVEL);
  }

  /** separación entre ruletas (en desarrollo cabe además la RULETA TEST) */
  private step() {
    const n = WHEEL.perDay + (this.showTest() ? 1 : 0);
    return Math.min(96, (this.pw - 210) / n);
  }

  /** RULETA TEST (solo desarrollo): siempre disponible, celeste, con la etiqueta TEST. */
  private testWheel() {
    const step = this.step();
    const x = -this.pw / 2 + PANEL_H * 0.22 + 12 + step / 2 + WHEEL.perDay * step;
    const c = this.scene.add.container(x, 4).setScale(SECONDARY_SCALE).setAlpha(0.82);
    this.add(c);
    const rim = this.scene.add.graphics();
    rim.fillStyle(NAVY, 1).fillCircle(0, 0, MINI_R + 5);
    rim.fillStyle(0x45e7ff, 1).fillCircle(0, 0, MINI_R + 2.5);
    c.add(rim);
    const face = this.scene.add.graphics();
    drawWheelFace(face, MINI_R, false);
    c.add(face);
    c.add(this.edgeShine(MINI_R + 3.5, 0x94bfef, 0.47));
    const tag = this.scene.add.graphics();
    tag.fillStyle(0x073e59, 1).fillRoundedRect(-27, MINI_R - 6, 54, 22, 9);
    tag.lineStyle(2, 0x45e7ff, 1).strokeRoundedRect(-27, MINI_R - 6, 54, 22, 9);
    c.add(tag);
    c.add(this.scene.add.text(0, MINI_R + 5, 'TEST', { fontFamily: FONT, fontSize: '14px', color: '#d8fbff' }).setOrigin(0.5).setLetterSpacing(1));
    c.setSize(MINI_R * 2 + 16, MINI_R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      this.scene.tweens.killTweensOf(c);
      this.scene.tweens.add({ targets: c, scale: { from: SECONDARY_SCALE * 0.9, to: SECONDARY_SCALE }, duration: 220, ease: 'Back.easeOut' });
      this.opts.onTest?.();
    });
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
    const h = Math.floor(ms / 3600_000);
    const m = Math.floor((ms % 3600_000) / 60_000);
    const s = Math.floor((ms % 60_000) / 1000);
    this.timer.setText(`REINICIO EN ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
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
    const ready = s === 'ready' || s === 'spun';
    // (21-11-2026, usuario) con ruleta-frame.webp: aro metálico con luces, indicador dorado y centro; si no cargó, el dibujo de siempre
    const framed = this.scene.textures.exists(FRAME.key);
    if (ready) {
      const aura = this.scene.add.circle(0, 0, framed ? MINI_R + 13 : MINI_R + 8, GOLD, selected ? 0.27 : 0.12).setBlendMode(Phaser.BlendModes.ADD);
      c.add(aura);
    }
    if (!framed) {
      const rim = this.scene.add.graphics();
      rim.fillStyle(NAVY, 1).fillCircle(0, 0, MINI_R + 5);
      rim.fillStyle(s === 'done' ? 0x55607a : GOLD, 1).fillCircle(0, 0, MINI_R + 2.5);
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

    if (s === 'done') {
      // ya cobrada: deshabilitada (gris y atenuada), sin animación
      c.add(this.scene.add.circle(0, 0, framed ? MINI_R + 10 : MINI_R + 3, 0x1a2238, 0.68));
    } else if (s === 'locked') {
      // por ganar: a color, sin candado; solo la que viene (la seleccionada) se mueve (vaivén suave); las demás, quietas
      face.setAngle(i * 23);
      if (selected) this.scene.tweens.add({ targets: face, angle: face.angle + 14, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const edgeColor = ready ? GOLD : selected ? 0x7ff0ff : 0x94bfef;
    const shine = this.edgeShine(framed ? MINI_R + 7 : MINI_R + 3.5, edgeColor, selected ? 0.92 : s === 'done' ? 0.32 : 0.54);
    c.add(shine);
    if (selected) {
      this.scene.tweens.add({ targets: shine, alpha: { from: 0.66, to: 1 }, duration: 1050, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (ready) {
      // Disponible o pendiente de cobrar: conserva el aviso y el acceso directo.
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
      else if (s === 'done') this.opts.onToast('Ya giraste esta ruleta. ¡Vuelve mañana!');
      else {
        const need = i + 1 - this.status.filter((x) => x !== 'locked').length;
        this.opts.onToast(need === 1 ? '¡Juega 1 partida para girarla!' : `¡Juega ${need} partidas hoy para girarla!`);
      }
    });
    c.once('destroy', () => this.scene.tweens.killTweensOf([c, face, shine]));
    return c;
  }
}
