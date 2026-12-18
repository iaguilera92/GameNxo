import Phaser from 'phaser';
import { C, textStyle } from './theme';
import { drawAbilityIcon, drawDisc } from './icons';
import type { AbilityIcon } from '../logic/Abilities';
import type { SmashPower } from '../domain/smashPowers';
import { BUTTON_ART } from './buttonArt';

/** Botón de habilidad circular con cooldown visible (relleno radial + anillo + segundos). */
export class AbilityButton extends Phaser.GameObjects.Container {
  private remaining = 0;
  private overlay: Phaser.GameObjects.Graphics;
  private ring: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Arc;
  private secs: Phaser.GameObjects.Text;
  private face: Phaser.GameObjects.Container;
  private armed = false;
  private hintGlow: Phaser.GameObjects.Arc;
  private hinting = false;
  /** (15-12-2026) brillo MORADO de la EVOLUCIÓN del defensivo lista (independiente del aviso dorado del tutorial) */
  private evoGlow: Phaser.GameObjects.Arc;
  private evoOn = false;
  enabled = true;
  // variante INFERNO DRIVE (mismo botón): aspecto de fuego, sin enfriamiento, con medidor de carga
  private infernoMode = false;
  /** velo gris del botón NO disponible (saque, sin raqueta, bloqueado por nivel) */
  private lockG!: Phaser.GameObjects.Graphics;
  private hyperWave?: Phaser.GameObjects.Arc;
  private labelText!: Phaser.GameObjects.Text;
  private subText!: Phaser.GameObjects.Text;
  private baseLabel = '';
  private baseSub = '';
  private fireRing?: Phaser.GameObjects.Arc;
  private meter?: Phaser.GameObjects.Container;
  private meterPips?: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly radius: number,
    private readonly cooldown: number,
    color: number,
    colorDark: number,
    icon: AbilityIcon,
    label: string,
    /** Devuelve false si ahora no se puede usar (no consume el cooldown). */
    private readonly onActivate: () => boolean,
  ) {
    super(scene, x, y);
    this.setScrollFactor(0).setDepth(5000);
    const R = radius;

    this.glow = scene.add.circle(0, 0, R + 20, 0xff9a2e, 0.0);
    this.add(this.glow);
    // aviso dorado (p. ej. SMASH potenciado disponible); independiente del brillo de "armado"
    this.hintGlow = scene.add.circle(0, 0, R + 16, 0xffc42e, 0).setStrokeStyle(5, 0xfff1b8, 0);
    this.add(this.hintGlow);
    this.evoGlow = scene.add.circle(0, 0, R + 16, 0xb06bff, 0).setStrokeStyle(5, 0xe3ccff, 0);
    this.add(this.evoGlow);

    this.face = scene.add.container(0, 0);
    this.add(this.face);
    const g = scene.add.graphics();
    drawDisc(g, R, color, colorDark);
    drawAbilityIcon(g, icon, R);
    this.face.add(g);

    this.lockG = scene.add.graphics();
    this.overlay = scene.add.graphics();
    this.ring = scene.add.graphics();
    this.add([this.lockG, this.overlay, this.ring]);
    this.secs = scene.add.text(0, 0, '', textStyle(Math.round(R * 1.2))).setOrigin(0.5); // (08-12-2026, usuario) el doble (antes R × 0,6)
    this.add(this.secs);
    this.baseLabel = label;
    // (25-11-2026, usuario) etiqueta un poco más abajo (antes R + 22: quedaba pegada al borde del botón), centrada bajo él
    this.labelText = scene.add.text(0, R + 32, label, textStyle(20)).setOrigin(0.5, 0.5);
    this.add(this.labelText);
    // nombre del poder equipado, en pequeño bajo la etiqueta
    this.subText = scene.add.text(0, R + 50, '', { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '14px', color: '#cfe0ff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    this.add(this.subText);

    this.setSize(R * 2 + 20, R * 2 + 20);
    this.setInteractive(new Phaser.Geom.Circle(R + 10, R + 10, R + 14), Phaser.Geom.Circle.Contains);
    this.on('pointerdown', () => this.tryActivate());
    scene.add.existing(this);
    this.redraw();
  }

  /** color del aro y del brillo con el botón armado (SMASH: el del poder elegido, SMASH_LOOK[el].ring) */
  private armedColor = 0xff9a2e;

  /** Cambia el color del aro y del brillo de "armado" (fuego = naranja de siempre). */
  setArmedColor(color: number) {
    this.armedColor = color;
    this.glow.setFillStyle(color, this.glow.fillAlpha);
    this.redraw();
  }

  /** Sustituye el dibujo por una imagen (si la textura no existe, se queda el dibujo). */
  setArt(key: string) {
    if (!this.scene.textures.exists(key)) return;
    this.face.removeAll(true);
    const d = this.radius * 2 + 16; // mismo tamaño que el disco dibujado (con su borde)
    this.face.add(this.scene.add.image(0, 0, key).setDisplaySize(d, d));
  }

  /**
   * Sustituye la cara del botón por un dibujo propio (21-11-2026: el DEFENSIVO equipado, p. ej. la SOMBRA, en vez del DASH de siempre). `draw` recibe
   * el Graphics y el radio del botón; se dibuja el mismo disco y borde que el resto de botones.
   */
  setDrawnFace(draw: (g: Phaser.GameObjects.Graphics, R: number) => void) {
    this.face.removeAll(true);
    const g = this.scene.add.graphics();
    draw(g, this.radius);
    this.face.add(g);
  }

  /** Bloquea / libera el botón (se ve atenuado y vibra si se pulsa mientras está bloqueado). */
  setEnabled(on: boolean) {
    this.enabled = on;
    this.redraw();
  }

  get ready() {
    // INFERNO DRIVE no depende del enfriamiento del SMASH
    return (this.infernoMode || this.remaining <= 0) && this.enabled;
  }

  get inferno() {
    return this.infernoMode;
  }

  /**
   * Cambia el botón a INFERNO DRIVE (tonos de fuego, aura y texto) o lo devuelve a su aspecto original.
   * Misma posición, tamaño y zona táctil.
   */
  /** Nombre del poder equipado (FUEGO, HIELO, DESTELLO…), bajo la etiqueta del botón. */
  setSubLabel(text: string) {
    this.baseSub = text;
    if (!this.infernoMode) this.subText.setText(text);
  }

  /** (25-11-2026) bloqueado por nivel: "NIVEL n" grande en el centro del botón (null lo quita) */
  private lockText?: Phaser.GameObjects.Container;
  setLockText(text: string | null) {
    this.lockText?.destroy();
    this.lockText = undefined;
    if (!text) return;
    const [word, num] = text.split(' ');
    const st = { fontFamily: '"Lilita One", "Arial Black", sans-serif', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 };
    const c = this.scene.add.container(0, 0);
    c.add(this.scene.add.text(0, -this.radius * 0.3, word, { ...st, fontSize: `${Math.round(this.radius * 0.36)}px` }).setOrigin(0.5));
    c.add(this.scene.add.text(0, this.radius * 0.34, num ?? '', { ...st, fontSize: `${Math.round(this.radius * 0.8)}px` }).setOrigin(0.5)); // (25-11-2026, usuario) el número más abajo (0,2 → 0,34): no choca con NIVEL
    this.add(c);
    this.lockText = c;
  }

  /** Sin etiqueta ni subtítulo (jugadores en nivel máximo: ya conocen los botones). */
  hideTexts() {
    this.labelText.setVisible(false);
    this.subText.setVisible(false);
  }

  /** destellos que titilan sobre el botón DORADO (ULTI legendaria) */
  private goldSparks: Phaser.GameObjects.Star[] = [];
  private goldMode = false;

  /**
   * `sub` = nombre del poder de la ULTI mientras el botón está en ese modo. `legend` (17-11-2026, usuario) = la ULTI equipada es LEGENDARIA:
   * el botón se pone DORADO y brillante (arte, aro, onda y destellos dorados) en vez del morado de siempre.
   */
  setInferno(on: boolean, sub = '', legend = false) {
    if (on === this.infernoMode && (!on || legend === this.goldMode)) {
      if (on) this.subText.setText(sub);
      return;
    }
    this.infernoMode = on;
    this.goldMode = on && legend;
    const gold = this.goldMode;
    // (21-11-2026, usuario) con el arte de la ULTI (rayo blanco sobre azul noche; BUTTON_ART.ulti) el botón lo usa en vez del ESPECIAL teñido de morado; la
    // ULTI legendaria sigue dorada (goldTexture sobre ese arte). Sin la imagen, todo como antes (morado).
    const ultiKey = this.scene.textures.exists(BUTTON_ART.ulti.key) ? BUTTON_ART.ulti.key : null;
    const blue = !!ultiKey && !gold;
    const R = this.radius;
    for (const o of this.face.list) {
      const img = o as Phaser.GameObjects.Image;
      if (typeof img.setTexture !== 'function' || !img.texture) continue;
      // arte del botón en MORADO (hipercarga): copia del arte con el tono girado, creada una vez
      if (on) {
        const src = img.texture.key;
        if (!img.getData('baseKey')) img.setData('baseKey', src);
        const base = ultiKey ?? (img.getData('baseKey') as string);
        // (21-11-2026, usuario) la ULTI (no legendaria) usa una copia AZUL MARINO BRILLANTE del arte, para no confundirse con btn-dash
        const key = gold ? goldTexture(this.scene, base) : ultiKey ? (navyShinyTexture(this.scene, ultiKey) ?? ultiKey) : hyperTexture(this.scene, base);
        img.clearTint();
        if (key) img.setTexture(key);
        else if (gold) img.setTint(0xffe27a, 0xfff1b8, 0xd99400, 0xffc42e);
        else img.setTint(0xb46bff, 0xe0b0ff, 0x6a1fe0, 0x9a45ff);
      } else {
        const base = img.getData('baseKey') as string | undefined;
        if (base) img.setTexture(base);
        img.clearTint();
      }
    }
    if (!this.fireRing) {
      this.fireRing = this.scene.add.circle(0, 0, R + 14, 0x7a2dff, 0.45).setStrokeStyle(6, 0xc77dff, 1).setVisible(false); // sin ADD: morado puro sobre cualquier cancha
      this.addAt(this.fireRing, 1);
      // onda de "hipercarga": anillo morado que sale del botón una y otra vez
      this.hyperWave = this.scene.add.circle(0, 0, R + 6, 0x000000, 0).setStrokeStyle(5, 0xb46bff, 1).setVisible(false);
      this.addAt(this.hyperWave, 1);
    }
    // colores: morado (hipercarga) o DORADO (ULTI legendaria)
    this.fireRing.setFillStyle(gold ? 0xd99400 : blue ? 0x2d6bff : 0x7a2dff, 0.45).setStrokeStyle(6, gold ? 0xffe27a : blue ? 0x7fd0ff : 0xc77dff, 1);
    this.hyperWave!.setStrokeStyle(5, gold ? 0xfff1b8 : blue ? 0x58b8ff : 0xb46bff, 1);
    this.setGoldSparks(gold);
    this.scene.tweens.killTweensOf(this.hyperWave!);
    this.hyperWave!.setVisible(on).setScale(1).setAlpha(1);
    if (on) this.scene.tweens.add({ targets: this.hyperWave, scale: 1.75, alpha: 0, duration: 750, repeat: -1, ease: 'Cubic.easeOut' });
    this.scene.tweens.killTweensOf(this.fireRing);
    this.fireRing.setVisible(on).setScale(1).setAlpha(1);
    if (on) {
      this.scene.tweens.add({ targets: this.fireRing, scale: 1.18, alpha: 0.5, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // disponible: rebote + destello
      this.scene.tweens.add({ targets: this.face, scale: { from: 1.3, to: 1 }, duration: 420, ease: 'Back.easeOut' });
    }
    this.labelText.setText(on ? 'ULTI' : this.baseLabel).setColor(on ? (gold ? '#ffe27a' : blue ? '#9fd8ff' : '#e0b0ff') : '#ffffff');
    this.subText.setText(on ? sub : this.baseSub).setColor(on ? (gold ? '#fff1b8' : blue ? '#bfe4ff' : '#e0b0ff') : '#cfe0ff');
    this.redraw();
  }

  /** Destellos de estrella que titilan alrededor del botón dorado (el brillo "shiny" de lo legendario). */
  private setGoldSparks(on: boolean) {
    for (const s of this.goldSparks) {
      this.scene.tweens.killTweensOf(s);
      s.destroy();
    }
    this.goldSparks = [];
    if (!on) return;
    const R = this.radius;
    const spots: [number, number, number][] = [[-0.62, -0.68, 7], [0.72, -0.4, 5.5], [0.35, 0.74, 6], [-0.8, 0.3, 4.5]];
    spots.forEach(([fx, fy, r], i) => {
      const st = this.scene.add.star(fx * R, fy * R, 4, r * 0.32, r, 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.4);
      this.add(st);
      this.goldSparks.push(st);
      this.scene.tweens.add({ targets: st, alpha: { from: 0, to: 1 }, scale: { from: 0.4, to: 1.2 }, angle: 90, duration: 420, delay: i * 260, yoyo: true, repeat: -1, repeatDelay: 500 + i * 120, ease: 'Sine.easeInOut' });
    });
  }

  /**
   * Carga de la ULTI: anillo exterior del botón partido en `max` tramos (uno por punto ganado). Cada punto llena el
   * tramo siguiente (con un pequeño destello); con todos llenos, pulseMeter() avisa que la ULTI está cargada.
   */
  setMeter(n: number, max: number) {
    if (!this.meter) {
      this.meter = this.scene.add.container(0, 0);
      this.meterPips = this.scene.add.graphics();
      this.meter.add(this.meterPips);
      this.addAt(this.meter, 1); // detrás de la cara del botón y de su anillo de enfriamiento
      // la etiqueta y el poder bajan un poco para que el anillo no los tape
      const { r, w } = this.meterGeo;
      this.labelText.setY(r + w / 2 + 12);
      this.subText.setY(r + w / 2 + 32);
    }
    const prev = this.meterN;
    this.meterN = Math.max(0, Math.min(n, max));
    this.meterMax = max;
    this.drawMeter();
    // el tramo recién ganado se enciende con un destello
    if (this.meterN > prev && this.meterN < max) this.flashSegment(this.meterN - 1);
  }
  private meterN = 0;
  private meterMax = 3;

  /** radio y grosor del anillo de carga (por fuera del enfriamiento y del aro de "armado") */
  private get meterGeo() {
    return { r: this.radius + 25, w: 7, gap: 0.2 };
  }
  private segArc(i: number) {
    const { gap } = this.meterGeo;
    const span = (Math.PI * 2) / this.meterMax;
    const a0 = -Math.PI / 2 + i * span + gap / 2;
    return { a0, a1: a0 + span - gap };
  }

  private drawMeter() {
    const g = this.meterPips!.clear();
    const { r, w } = this.meterGeo;
    const full = this.meterN >= this.meterMax;
    for (let i = 0; i < this.meterMax; i++) {
      const { a0, a1 } = this.segArc(i);
      const on = i < this.meterN;
      // contorno oscuro + tramo (vacío = azul apagado; lleno = morado; todo lleno = morado claro)
      g.lineStyle(w + 4, C.outline, 0.9).beginPath().arc(0, 0, r, a0, a1, false).strokePath();
      g.lineStyle(w, on ? (full ? 0xd59bff : 0x9a45ff) : 0x2a3a66, 1).beginPath().arc(0, 0, r, a0, a1, false).strokePath();
      if (on) g.lineStyle(2, 0xf0d6ff, 0.8).beginPath().arc(0, 0, r - w / 2 + 1.5, a0 + 0.04, a1 - 0.04, false).strokePath();
    }
  }

  /** Destello sobre un tramo recién llenado. */
  private flashSegment(i: number) {
    const { r, w } = this.meterGeo;
    const { a0, a1 } = this.segArc(i);
    const f = this.scene.add.graphics();
    f.lineStyle(w + 6, 0xf0d6ff, 1).beginPath().arc(0, 0, r, a0, a1, false).strokePath();
    this.addAt(f, 2);
    this.scene.tweens.add({ targets: f, alpha: 0, scale: 1.12, duration: 420, ease: 'Cubic.easeOut', onComplete: () => f.destroy() });
  }

  /** ULTI cargada (los 3 tramos llenos): el anillo y el botón laten y sale una onda morada. */
  pulseMeter() {
    if (!this.meter) return;
    this.scene.tweens.killTweensOf(this.meter);
    this.meter.setScale(1);
    this.scene.tweens.add({ targets: this.meter, scale: { from: 1.22, to: 1 }, duration: 520, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.face, scale: { from: 1.25, to: 1 }, duration: 520, ease: 'Back.easeOut' });
    const { r } = this.meterGeo;
    for (let k = 0; k < 2; k++) {
      const wave = this.scene.add.circle(0, 0, r, 0x000000, 0).setStrokeStyle(6, 0xd59bff, 1);
      this.addAt(wave, 1);
      this.scene.tweens.add({ targets: wave, scale: 1.6, alpha: 0, delay: k * 160, duration: 600, ease: 'Cubic.easeOut', onComplete: () => wave.destroy() });
    }
  }

  private shake() {
    this.scene.tweens.add({ targets: this.face, x: { from: -6, to: 6 }, duration: 50, yoyo: true, repeat: 2, onComplete: () => (this.face.x = 0) });
  }

  /** (07-12-2026) se llama al pulsar mientras recarga */
  onNotReady?: () => void;

  tryActivate(): boolean {
    if (!this.ready) {
      this.shake();
      this.onNotReady?.(); // (07-12-2026) la escena avisa por qué (p. ej. DEFENSIVO recargando)
      return false;
    }
    this.scene.tweens.killTweensOf(this.face);
    this.face.setScale(1);
    this.face.x = 0;
    if (!this.onActivate()) {
      this.shake();
      return false;
    }
    if (!this.infernoMode) this.remaining = this.cooldown;
    this.scene.tweens.add({ targets: this.face, scale: 0.82, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
    this.redraw();
    return true;
  }

  /** Adelanta la recarga `s` segundos (premio de la racha de PERFECTO). true = estaba recargando. */
  reduceCooldown(s: number): boolean {
    if (this.infernoMode || this.remaining <= 0) return false;
    this.remaining = Math.max(0, this.remaining - s);
    this.redraw();
    return true;
  }

  /** Aviso dorado pulsante (sin cambiar el cooldown ni el estado armado). */
  setHint(on: boolean) {
    if (on === this.hinting) return;
    this.hinting = on;
    this.scene.tweens.killTweensOf(this.hintGlow);
    if (on) {
      this.hintGlow.setScale(1).setFillStyle(0xffc42e, 0.35).setStrokeStyle(5, 0xfff1b8, 0.95);
      this.scene.tweens.add({ targets: this.hintGlow, scale: 1.18, alpha: { from: 1, to: 0.45 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      this.hintGlow.setScale(1).setAlpha(1).setFillStyle(0xffc42e, 0).setStrokeStyle(5, 0xfff1b8, 0);
    }
  }

  /** (14-12-2026) lo que dibuja la EVOLUCIÓN lista: el fuego morado (detrás de la cara) y el aro y la estrella (delante) */
  private evoBack?: Phaser.GameObjects.Container;
  private evoFront?: Phaser.GameObjects.Container;
  /**
   * (15-12-2026, usuario) EVOLUCIÓN del defensivo lista. (14-12-2026, usuario) el botón toma el diseño del NIVEL 5 del diálogo EVOLUCIÓN
   * (ui/DefensiveEvoView.ts addEvoIcon): lenguas de fuego morado alrededor que laten, el arte con un velo morado claro, un aro morado y una
   * estrella que destella. Las lenguas son imágenes de una textura hecha una vez (sin Graphics por cuadro).
   */
  setEvoReady(on: boolean) {
    if (on === this.evoOn) return;
    this.evoOn = on;
    const sc = this.scene;
    sc.tweens.killTweensOf(this.evoGlow);
    this.evoGlow.setScale(1).setAlpha(1).setFillStyle(0xb06bff, 0).setStrokeStyle(6, 0xe3ccff, 0);
    for (const c of [this.evoBack, this.evoFront]) {
      if (!c) continue;
      c.list.forEach((o) => sc.tweens.killTweensOf(o));
      c.destroy(true);
    }
    this.evoBack = this.evoFront = undefined;
    for (const o of this.face.list) {
      const img = o as Phaser.GameObjects.Image;
      if (typeof img.setTint !== 'function') continue;
      if (on) img.setTint(0xf0e2ff, 0xf0e2ff, 0xd9b8ff, 0xd9b8ff);
      else img.clearTint();
    }
    if (!on) return;
    const R = this.radius + 8;
    const ADD = Phaser.BlendModes.ADD;
    const key = ensureEvoTongue(sc);
    const back = sc.add.container(0, 0);
    this.evoBack = back; // (18-12-2026, usuario) sin guardarlos, al usar la evolución el fuego y el aro seguían en el botón
    this.addAt(back, this.getIndex(this.face));
    const N = 14;
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
      const L = R * (0.5 + 0.12 * ((i * 7) % 4));
      const t = sc.add.image(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, key).setOrigin(0.5, 1).setRotation(a + Math.PI / 2).setBlendMode(ADD);
      t.setScale((R * 0.4) / EVO_TONGUE.w, L / EVO_TONGUE.h);
      back.add(t);
      sc.tweens.add({ targets: t, scaleY: { from: t.scaleY * 0.6, to: t.scaleY * 1.25 }, scaleX: { from: t.scaleX * 0.85, to: t.scaleX * 1.1 }, alpha: { from: 0.7, to: 1 }, duration: 300 + (i % 5) * 70, yoyo: true, repeat: -1, delay: (i * 53) % 300, ease: 'Sine.easeInOut' });
    }
    back.add(sc.add.circle(0, 0, R - 2, 0x2a0a66, 1).setStrokeStyle(3, 0x5a2bc4, 1));
    const front = sc.add.container(0, 0);
    this.evoFront = front;
    this.addAt(front, this.getIndex(this.face) + 1);
    const ring = sc.add.circle(0, 0, this.radius + 7).setStrokeStyle(4, 0xc9a0ff, 0.95).setBlendMode(ADD);
    const star = sc.add.star(this.radius * 0.5, -this.radius * 0.55, 4, 1.4, this.radius * 0.36, 0xffffff, 1).setBlendMode(ADD).setAlpha(0);
    front.add([ring, star]);
    sc.tweens.add({ targets: ring, alpha: { from: 0.95, to: 0.45 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sc.tweens.add({ targets: star, alpha: { from: 0, to: 1 }, scale: { from: 0.4, to: 1.2 }, angle: 60, duration: 650, yoyo: true, repeat: -1, repeatDelay: 600 });
    // entra de golpe: rebote del botón
    sc.tweens.add({ targets: this.face, scale: { from: 1.25, to: 1 }, duration: 420, ease: 'Back.easeOut' });
  }
  /** Deja la habilidad lista otra vez, sin recarga (p. ej. ESPECIAL armado que no llegó a usarse en el punto). */
  resetCooldown() {
    this.remaining = 0;
    this.redraw();
  }

  setArmed(a: boolean) {
    this.armed = a;
    this.scene.tweens.killTweensOf(this.glow);
    if (a) {
      this.glow.setAlpha(0.6);
      this.scene.tweens.add({ targets: this.glow, alpha: 0.15, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
    } else {
      this.glow.setAlpha(0).setScale(1);
    }
    this.redraw();
  }

  update(dt: number) {
    if (this.remaining > 0) {
      this.remaining = Math.max(0, this.remaining - dt);
      if (this.remaining === 0) {
        // listo: rebote + destello
        this.scene.tweens.add({ targets: this.face, scale: { from: 1.25, to: 1 }, duration: 380, ease: 'Back.easeOut' });
        this.emit('cooldown-ready'); // (14-12-2026) terminó la recarga (la EVOLUCIÓN del defensivo espera este momento)
      }
      // (02-12-2026, rendimiento) antes se redibujaba en CADA fotograma (3 Graphics con arco y porción); ahora solo cuando el anillo avanza
      // un paso visible (1/120 de vuelta), cambia el segundo o termina
      const q = this.remaining === 0 ? -1 : Math.ceil((this.remaining / this.cooldown) * 120) * 1000 + Math.ceil(this.remaining);
      if (q !== this.lastStep) {
        this.lastStep = q;
        this.redraw();
      }
    }
  }
  /** último paso dibujado de la recarga (ver update) */
  private lastStep = -2;

  private redraw() {
    const R = this.radius;
    this.overlay.clear();
    this.ring.clear();
    // en modo INFERNO no se muestra el enfriamiento del SMASH (sigue contando por detrás)
    const busy = this.remaining > 0 && !this.infernoMode;
    this.face.setAlpha(busy ? 0.55 : 1);
    // NO disponible (durante el saque y su resto, sin raqueta, bloqueado por nivel): se ve GRIS apagado, no solo atenuado
    this.lockG.clear();
    if (!this.enabled) {
      this.lockG.fillStyle(0x4b5262, 0.86).fillCircle(0, 0, R + 7);
      this.lockG.lineStyle(5, 0x8a93a6, 0.9).strokeCircle(0, 0, R + 8);
    }
    this.labelText?.setColor(this.enabled ? '#ffffff' : '#8f98a8');
    this.subText?.setColor(this.enabled ? '#cfe0ff' : '#7a8394');
    if (busy) {
      const frac = this.remaining / this.cooldown; // parte que falta
      const start = -Math.PI / 2;
      // relleno oscuro radial (lo que falta por cargar)
      this.overlay.fillStyle(0x0b0620, 0.6);
      this.overlay.slice(0, 0, R - 2, start, start + frac * Math.PI * 2, false).fillPath();
      // anillo de progreso (lo ya cargado)
      this.ring.lineStyle(8, C.outline, 1).strokeCircle(0, 0, R + 12);
      this.ring.lineStyle(5, 0xffe066, 1);
      this.ring.beginPath();
      this.ring.arc(0, 0, R + 12, start, start + (1 - frac) * Math.PI * 2, false);
      this.ring.strokePath();
      this.secs.setText(String(Math.ceil(this.remaining)));
    } else {
      this.secs.setText('');
    }
    if (this.armed) this.ring.lineStyle(6, this.armedColor, 1).strokeCircle(0, 0, R + 16);
  }
}

/**
 * Copia de una textura con el tono girado a morado (canvas con filtro hue-rotate). null si no se puede
 * (sin canvas / sin filtros): entonces se usa un tinte.
 */
/** (17-11-2026) Copia DORADA brillante del arte (ULTI legendaria), como hyperTexture. null si no hay filtros de canvas (se usa un tinte). */
export function goldTexture(scene: Phaser.Scene, key: string): string | null {
  const out = `${key}-gold`;
  if (scene.textures.exists(out)) return out;
  const srcImg = scene.textures.get(key)?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!srcImg || !srcImg.width) return null;
  const tex = scene.textures.createCanvas(out, srcImg.width, srcImg.height);
  const ctx = tex?.getContext();
  if (!tex || !ctx || !('filter' in ctx)) {
    if (tex) scene.textures.remove(out);
    return null;
  }
  ctx.filter = 'grayscale(1) sepia(1) saturate(3.2) hue-rotate(-10deg) brightness(1.35) contrast(1.1)';
  ctx.drawImage(srcImg, 0, 0);
  ctx.filter = 'none';
  // brillo diagonal de metal pulido (solo sobre el dibujo)
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, 0, srcImg.width, srcImg.height);
  g.addColorStop(0.25, 'rgba(255,255,255,0)');
  g.addColorStop(0.42, 'rgba(255,250,220,0.5)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.58, 'rgba(255,250,220,0.5)');
  g.addColorStop(0.75, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, srcImg.width, srcImg.height);
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
  return out;
}

/**
 * (21-11-2026, usuario) Copia AZUL MARINO BRILLANTE del arte de la ULTI: el botón se parecía demasiado al btn-dash (azul claro plano). Aquí
 * el fondo se lleva a un azul marino más profundo y con más contraste, y se pasa un barrido de brillo diagonal (como el dorado). El rayo
 * blanco del centro se mantiene claro. null si no hay filtros de canvas (entonces el botón usa el arte tal cual).
 */
export function navyShinyTexture(scene: Phaser.Scene, key: string): string | null {
  const out = `${key}-navy`;
  if (scene.textures.exists(out)) return out;
  const srcImg = scene.textures.get(key)?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!srcImg || !srcImg.width) return null;
  const tex = scene.textures.createCanvas(out, srcImg.width, srcImg.height);
  const ctx = tex?.getContext();
  if (!tex || !ctx || !('filter' in ctx)) {
    if (tex) scene.textures.remove(out);
    return null;
  }
  // azul marino más profundo y contrastado (sin virar demasiado el tono para no ensuciar el rayo blanco)
  ctx.filter = 'saturate(1.5) brightness(0.82) contrast(1.22) hue-rotate(-12deg)';
  ctx.drawImage(srcImg, 0, 0);
  ctx.filter = 'none';
  // barrido de brillo diagonal, solo sobre el dibujo (source-atop)
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, 0, srcImg.width, srcImg.height);
  g.addColorStop(0.28, 'rgba(180,220,255,0)');
  g.addColorStop(0.46, 'rgba(180,220,255,0.35)');
  g.addColorStop(0.5, 'rgba(230,245,255,0.6)');
  g.addColorStop(0.54, 'rgba(180,220,255,0.35)');
  g.addColorStop(0.72, 'rgba(180,220,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, srcImg.width, srcImg.height);
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
  return out;
}

export function hyperTexture(scene: Phaser.Scene, key: string): string | null {
  const out = `${key}-hyper`;
  if (scene.textures.exists(out)) return out;
  const srcImg = scene.textures.get(key)?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!srcImg || !srcImg.width) return null;
  const tex = scene.textures.createCanvas(out, srcImg.width, srcImg.height);
  const ctx = tex?.getContext();
  if (!tex || !ctx || !('filter' in ctx)) {
    // sin filtros de canvas: quita la textura vacía recién creada (si no, la siguiente llamada la daría por buena y el botón se vería invisible)
    if (tex) scene.textures.remove(out);
    return null;
  }
  // rojo/naranja → morado
  ctx.filter = 'hue-rotate(-95deg) saturate(1.25) brightness(1.05)';
  ctx.drawImage(srcImg, 0, 0);
  ctx.filter = 'none';
  tex.refresh();
  return out;
}

/** Filtro de canvas por poder del SMASH (sobre el arte rojo/naranja del botón). */
const ELEMENT_FILTER: Record<Exclude<SmashPower, 'fire'>, string> = {
  default: 'grayscale(1) brightness(1.55) contrast(1.05)', // (24-11-2026) DEFAULT: plateado
  ice: 'hue-rotate(205deg) saturate(1.15) brightness(1.1)', // azul hielo
  wind: 'hue-rotate(110deg) saturate(1.05) brightness(1.1)', // verde
  // amarillo eléctrico: girar el tono del rojo deja manchas naranja y verdes; se pasa a luz, se tiñe en sepia y se satura
  lightning: 'grayscale(1) sepia(1) saturate(5) hue-rotate(14deg) brightness(1.45)',
  shadow: 'hue-rotate(255deg) saturate(1.3) brightness(0.8)', // morado oscuro
  light: 'grayscale(1) sepia(1) saturate(1.6) hue-rotate(-8deg) brightness(2.1)', // blanco dorado luminoso
  comet: 'hue-rotate(195deg) saturate(1.5) brightness(1.2)', // (17-11-2026) COMETA: azul intenso
  girasol: 'grayscale(1) sepia(1) saturate(5) hue-rotate(5deg) brightness(1.3)',
  prism: 'hue-rotate(260deg) saturate(1.6) brightness(1.2)',
  paint: 'hue-rotate(305deg) saturate(1.6) brightness(1.15)',
  dragon: 'hue-rotate(-12deg) saturate(1.8) brightness(1.05) contrast(1.15)', // (18-11-2026) DRAGÓN: rojo fuego intenso
  kraken: 'hue-rotate(165deg) saturate(1.5) brightness(1.12)',
  lava: 'saturate(1.5) brightness(1.08) contrast(1.1)', // (09-12-2026) LAVA: naranja fuego (el botón ya es rojo/naranja)
  pixel: 'hue-rotate(300deg) saturate(1.6) brightness(1.12) contrast(1.15)', // (10-12-2026) PIXEL: magenta retro
};

/**
 * Copia de una textura con el tono girado al color de un poder del SMASH (hielo = azul, viento = verde, rayo = amarillo). El fuego devuelve la misma textura.
 * null si no se puede (sin canvas / sin filtros): quien llama deja el arte como está.
 */
export function elementTexture(scene: Phaser.Scene, key: string, el: SmashPower): string | null {
  if (el === 'fire' || el === 'default') return key; // (26-11-2026, usuario) DEFAULT en ROJO (el plateado parecía bloqueado)
  const out = `${key}-${el}`;
  if (scene.textures.exists(out)) return out;
  const srcImg = scene.textures.get(key)?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!srcImg || !srcImg.width) return null;
  const tex = scene.textures.createCanvas(out, srcImg.width, srcImg.height);
  const ctx = tex?.getContext();
  if (!tex || !ctx || !('filter' in ctx)) {
    if (tex) scene.textures.remove(out); // igual que hyperTexture: sin textura vacía registrada
    return null;
  }
  // el arte es rojo/naranja: se gira el tono al color de cada poder
  ctx.filter = ELEMENT_FILTER[el];
  ctx.drawImage(srcImg, 0, 0);
  ctx.filter = 'none';
  tex.refresh();
  return out;
}
/** (14-12-2026) lengua de fuego morado de la EVOLUCIÓN (3 capas, como en el diálogo EVOLUCIÓN): textura hecha una vez, base abajo al centro */
const EVO_TONGUE = { key: 'fx-evo-tongue', w: 40, h: 64 } as const;
function ensureEvoTongue(scene: Phaser.Scene): string {
  const T = EVO_TONGUE;
  if (scene.textures.exists(T.key)) return T.key;
  const g = scene.make.graphics({}, false);
  const cx = T.w / 2;
  const tear = (len: number, wid: number, col: number, al: number) =>
    g.fillStyle(col, al).fillPoints([{ x: cx - wid, y: T.h }, { x: cx - wid * 0.8, y: T.h - len * 0.5 }, { x: cx, y: T.h - len }, { x: cx + wid * 0.8, y: T.h - len * 0.5 }, { x: cx + wid, y: T.h }], true);
  tear(T.h, T.w / 2, 0x5a1fd8, 0.55);
  tear(T.h * 0.7, (T.w / 2) * 0.62, 0x9b5cff, 0.75);
  tear(T.h * 0.4, (T.w / 2) * 0.3, 0xe9d5ff, 0.9);
  g.generateTexture(T.key, T.w, T.h);
  g.destroy();
  return T.key;
}
