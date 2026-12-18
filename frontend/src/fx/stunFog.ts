import Phaser from 'phaser';

/**
 * NIEBLA DEL ATURDIDO (14-11-2026): mientras el JUGADOR está aturdido (ESPECIAL / ULTI recibidos) pierde visión: todo se
 * ve difuso y velado, salvo un círculo claro alrededor de su personaje. Es leve: se sigue viendo algo de la cancha.
 * Solo en el teléfono del aturdido (el rival no la ve). Barata: una sola imagen con degradado radial (sin shaders, que
 * en la APK dan problemas), que sigue al personaje y late suave.
 */
const KEY = 'stun-fog';
const SIZE = 512;
/** radio claro (fracción del radio de la textura) y opacidad máxima del velo en los bordes */
const CLEAR = 0.14;
const MAX_ALPHA = 0.55;
/** DESENFOQUE real de la cámara del juego (WebGL; el marcador y los botones van en otra cámara y quedan nítidos) */
const BLUR_MAX = 2.4;
// Cada paso dibuja dos veces toda la cámara. El velo radial aporta el resto de la pérdida de nitidez.
const BLUR_STEPS = 2;
/** la niebla se desvanece durante el último tramo del aturdido (ms) */
const FADE_OUT_MS = 1000;
/**
 * (18-12-2026, log online: el iPhone bajaba de 60 a 34-40 FPS los ~2 s de cada aturdido) el desenfoque redibuja toda la cámara varias veces.
 * En iPhone / iPad no se usa; en el resto, si con él los cuadros pasan de BLUR_SLOW_MS (promedio, tras BLUR_PROBE cuadros) se quita y no vuelve
 * en lo que queda de la sesión. Sin desenfoque, el velo es un poco más opaco (MAX_ALPHA_NO_BLUR) para que se pierda visión igual.
 */
const BLUR_SLOW_MS = 21;
const BLUR_PROBE = 10;
const MAX_ALPHA_NO_BLUR = 0.66;
let blurOff = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

function ensureTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(KEY)) return;
  const tex = scene.textures.createCanvas(KEY, SIZE, SIZE);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  const r = SIZE / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  // degradado suave y continuo (sin manchas): claro alrededor del personaje y velado hacia los bordes
  g.addColorStop(0, 'rgba(22, 28, 50, 0)');
  g.addColorStop(CLEAR, 'rgba(22, 28, 50, 0)');
  g.addColorStop(CLEAR + 0.1, 'rgba(24, 30, 54, 0.3)');
  g.addColorStop(0.4, 'rgba(26, 32, 58, 0.62)');
  g.addColorStop(0.7, 'rgba(28, 34, 62, 0.82)');
  g.addColorStop(1, 'rgba(30, 36, 64, 0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  tex.refresh();
}

export class StunFog {
  private img: Phaser.GameObjects.Image;
  private until = 0;
  private k = 0;
  private blur: Phaser.FX.Blur | null = null;
  /** medición de cuadros con el desenfoque puesto (último instante, cuadros y suma de ms) */
  private probeAt = 0;
  private probeN = 0;
  private probeMs = 0;
  /**
   * Cámara NÍTIDA solo para el personaje aturdido (sin desenfoque ni velo): la principal (desenfocada) deja de dibujarlo y
   * esta, encima de la principal y bajo la interfaz, lo dibuja como siempre. Las cámaras se reparten los objetos con
   * cameraFilter (view/uiCamera.ts lo recalcula antes de cada render; aquí se ajusta después).
   */
  private sharp: Phaser.Cameras.Scene2D.Camera | null = null;

  /** otros objetos que se ven NÍTIDOS sobre la niebla (el texto ¡ATURDIDO!) mientras existan */
  private keep = new Set<Phaser.GameObjects.GameObject>();

  /** (14-11-2026) `o` se ve nítido y por encima del velo (sin desenfoque) hasta que se destruya. */
  keepSharp(o: Phaser.GameObjects.GameObject) {
    if (this.keep.has(o)) return;
    this.keep.add(o);
    o.once(Phaser.GameObjects.Events.DESTROY, () => this.keep.delete(o));
  }

  /** objetos que ya existían al recibir el golpe (`keepNew`) y hasta cuándo lo NUEVO se ve nítido */
  private base: Set<Phaser.GameObjects.GameObject> | null = null;
  private newUntil = 0;

  /**
   * (19-11-2026, usuario) Lo que aparece en los próximos `ms` (el IMPACTO del golpe recibido, sus chispas y destellos aunque salgan con
   * retraso) se ve NÍTIDO, sin el velo ni el desenfoque. `base` = los objetos que había ANTES del impacto (foto de children.list).
   */
  keepNew(base: Set<Phaser.GameObjects.GameObject>, ms: number) {
    this.base = base;
    this.newUntil = this.scene.time.now + ms;
  }

  /** marca como nítidos los objetos creados desde la foto (mientras dura la ventana de keepNew) */
  private grabNew() {
    const base = this.base;
    if (!base) return;
    if (this.scene.time.now > this.newUntil) {
      this.base = null;
      return;
    }
    // (08-12-2026, usuario: "la instrucción sale dos veces") sin la interfaz (scrollFactor 0, p. ej. los avisos del tutorial): ya la dibuja la cámara de
    // interfaz; en la nítida (con el zoom de la cancha) salía una SEGUNDA copia
    for (const o of this.scene.children.list) {
      if (base.has(o) || o === this.img) continue;
      if ((o as unknown as { scrollFactorX?: number }).scrollFactorX === 0) continue;
      this.keepSharp(o);
    }
  }

  constructor(private scene: Phaser.Scene, private target: () => Phaser.GameObjects.GameObject) {
    ensureTexture(scene);
    // por encima de la cancha y los personajes, bajo la interfaz (botones y marcador van en profundidades ≥ 5000)
    this.img = scene.add.image(0, 0, KEY).setDepth(4600).setAlpha(0).setVisible(false);
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.filter, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.filter, this));
  }

  /** Reparto de objetos entre cámaras mientras dura: el personaje solo en la nítida; el resto, nunca en la nítida. */
  private filter() {
    this.grabNew();
    const sh = this.sharp;
    if (!sh) return;
    const main = this.scene.cameras.main;
    const t = this.target();
    for (const o of this.scene.children.list) {
      if (o === t || this.keep.has(o)) o.cameraFilter = (o.cameraFilter | main.id) & ~sh.id; // ni la principal ni la de interfaz: la nítida
      else o.cameraFilter |= sh.id;
    }
  }

  private addSharp() {
    const mgr = this.scene.cameras;
    const cam = mgr.add(0, 0, this.scene.scale.width, this.scene.scale.height, false, 'stun-sharp');
    cam.transparent = true;
    // justo encima de la principal (debajo de la interfaz)
    const list = mgr.cameras;
    list.splice(list.indexOf(cam), 1);
    list.splice(list.indexOf(mgr.main) + 1, 0, cam);
    this.sharp = cam;
  }

  private removeSharp() {
    if (!this.sharp) return;
    const t = this.target();
    t.cameraFilter &= ~this.scene.cameras.main.id; // vuelve a la principal (uiCamera lo reclasifica igual)
    this.scene.cameras.remove(this.sharp, true);
    this.sharp = null;
  }

  /** Empieza (o alarga) la niebla durante `ms`. */
  start(ms: number) {
    this.until = Math.max(this.until, this.scene.time.now + ms);
  }

  /** Quita la niebla ya (punto nuevo). */
  clear() {
    this.until = 0;
    this.base = null;
  }
  // (el desenfoque se quita solo cuando la niebla termina de apagarse: update)

  /** Cada fotograma: centrada en el personaje (`x`, `y` = pantalla), tamaño según la cámara, entra y sale suave. */
  update(dt: number, x: number, y: number) {
    const left = this.until - this.scene.time.now;
    const on = left > 0;
    // entra rápido; en el ÚLTIMO SEGUNDO del aturdido se va desvaneciendo (vuelve la visión de a poco)
    const want = on ? Math.min(1, left / FADE_OUT_MS) : 0;
    this.k += (want - this.k) * Math.min(1, dt * 8);
    const cam = this.scene.cameras.main;
    if (this.k < 0.01 && !on) {
      if (this.img.visible) this.img.setVisible(false);
      this.k = 0;
      if (this.blur) {
        cam.postFX?.remove(this.blur);
        this.blur = null;
      }
      this.removeSharp();
      return;
    }
    if (!this.sharp) this.addSharp();
    // la nítida sigue a la principal (mismo encuadre)
    this.sharp!.setScroll(cam.scrollX, cam.scrollY).setZoom(cam.zoom).setSize(cam.width, cam.height);
    // desenfoque de toda la cancha (solo WebGL); sube y baja con la niebla
    if (!this.blur && !blurOff && this.scene.renderer.type === Phaser.WEBGL && cam.postFX) {
      this.blur = cam.postFX.addBlur(0, 2, 2, 0, undefined, BLUR_STEPS);
      this.probeAt = 0;
      this.probeN = 0;
      this.probeMs = 0;
    }
    if (this.blur) {
      this.blur.strength = BLUR_MAX * this.k;
      this.probeBlur(cam);
    }
    // cubre toda la vista aunque el personaje esté en un borde
    const cover = Math.hypot(cam.worldView.width, cam.worldView.height) * 2.2;
    const pulse = 1 + Math.sin(this.scene.time.now / 380) * 0.04;
    this.img
      .setVisible(true)
      .setPosition(x, y)
      .setDisplaySize(cover * pulse, cover * pulse)
      .setAlpha((this.blur ? MAX_ALPHA : MAX_ALPHA_NO_BLUR) * this.k);
  }

  /** Mide los cuadros (tiempo real) con el desenfoque: si el teléfono no da, lo quita y no lo vuelve a usar en la sesión. */
  private probeBlur(cam: Phaser.Cameras.Scene2D.Camera) {
    const now = performance.now();
    const prev = this.probeAt;
    this.probeAt = now;
    if (!prev || now - prev > 250) return; // el primer cuadro o tras una pausa (segundo plano, cinemática): no cuenta
    this.probeN++;
    this.probeMs += now - prev;
    if (this.probeN < BLUR_PROBE) return;
    const slow = this.probeMs / this.probeN > BLUR_SLOW_MS;
    this.probeN = 0;
    this.probeMs = 0;
    if (!slow || !this.blur) return;
    blurOff = true;
    cam.postFX?.remove(this.blur);
    this.blur = null;
  }

  destroy() {
    this.removeSharp();
    if (this.blur) this.scene.cameras.main.postFX?.remove(this.blur);
    this.blur = null;
    this.img.destroy();
  }
}
