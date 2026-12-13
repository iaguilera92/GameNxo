import Phaser from 'phaser';
import { project } from '../view/projection';
import { LOB_SMASH, type LobState } from '../logic/LobSmash';

/**
 * Indicador de caída del globo: círculo en el SUELO de la cancha, en perspectiva (se proyecta un
 * círculo de cancha con la misma métrica que el alcance: el lateral pesa 1,25). Solo visual.
 *
 * Aspecto: disco suave (degradado radial), anillo neón con halo, marcas que giran y un LATIDO
 * (doble pulso "pum-pum") que emite ondas hacia fuera. Más rápido y dorado cuando toca rematar.
 *
 * Estados de color:
 *   neutro      cian (contrasta con pista azul y con arcilla)
 *   listo       dorado (el receptor está dentro y la ventana del SMASH potenciado está abierta)
 *   fuera       rojo (el globo cae fuera de la cancha)
 */
const COL = {
  neutral: 0x37e0ff,
  ready: 0xffc42e,
  out: 0xff5a6a,
};

/**
 * (10-12-2026, usuario: "este círculo TAL CUAL, sin modificaciones; solo el cambio de color con el personaje dentro") hoja del CÍRCULO del SUPER SMASH:
 * 8 aros ovalados (ya en perspectiva) en 4 × 2 cuadros de 444, transparente. Azul (la hoja del usuario sin cambios) y la MISMA en DORADO
 * (tools/build-lob-ring-fx.py, fuente art/lob-ring/lob-target-ring-blue-hd-source.png). Se dibuja con escala PAREJA (no se estira: queda con su forma);
 * en cada cuadro el aro mide `ringW` px de ancho con su centro en (222, `ringCy`). Sin puntas ni otros añadidos.
 */
const LOB_TARGET = { blue: 'lob-ring-blue', gold: 'lob-ring-gold', frame: 444, frames: 8, fps: 12, ringW: 381, ringCy: 254 } as const;
/**
 * Con la hoja: al pararse en el círculo pasa a DORADO en `goldS` s y se agranda `grow`; al saltar (desaparece con alguien dentro) se agranda
 * `jumpGrow` más mientras se apaga en `outS`; sin nadie dentro se ACHICA hasta desaparecer (azul) en `outS`.
 */
const SHEET = { goldS: 0.15, grow: 0.12, jumpGrow: 0.25, outS: 0.35 };

/** Carga las hojas animadas del círculo (azul y dorada). */
export function queueLobMarker(load: Phaser.Loader.LoaderPlugin) {
  for (const key of [LOB_TARGET.blue, LOB_TARGET.gold]) {
    if (!load.textureManager.exists(key)) load.spritesheet(key, `assets/fx/${key}.webp`, { frameWidth: LOB_TARGET.frame, frameHeight: LOB_TARGET.frame });
  }
}

/** Latido: periodo (s) y amplitud del pulso, por estado. */
const BEAT = {
  neutral: { period: 0.95, amp: 0.1 },
  ready: { period: 0.55, amp: 0.15 },
};

interface Ripple {
  age: number;
  color: number;
}

/** Al entrar alguien en el círculo: el mismo círculo da un giro (spinS) y se agranda `grow` (x) en growS; al salir vuelve en shrinkS. */
const ENTER = { spinS: 0.6, growS: 0.35, shrinkS: 0.3, grow: 0.08 };
/** Al desaparecer: dura FADE_S y se agranda hasta (1 + EXPAND) veces su radio */
const FADE_S = 0.4;
/** (10-12-2026, usuario) al aparecer: parte en APPEAR.from de su tamaño y crece hasta el suyo en APPEAR.s */
const APPEAR = { s: 0.5, from: 0.15 };
const EXPAND = 0.3; // (09-12-2026, usuario: "se extendió mucho") antes 0,9: lo importante es el personaje

export class LobMarker {
  private g: Phaser.GameObjects.Graphics;
  private sprite: Phaser.GameObjects.Sprite | null = null;
  /** la misma hoja en dorado, encima de la azul y en su mismo cuadro (aparece al pararse alguien en el círculo) */
  private goldSprite: Phaser.GameObjects.Sprite | null = null;
  /** Puntas V independientes: cuatro copias giradas y animadas alrededor del aro. */
  private vTips: Phaser.GameObjects.Image[] = [];
  /** 0..1: cuánto dorado tiene el círculo */
  private goldK = 0;
  /** 0..1: avance de la entrada (crece de chico a su tamaño en APPEAR.s) */
  private appearK = 0;
  private wasInside = false;
  /** 0..1: cuánto está agrandado el círculo; 0..1: avance del giro de entrada (1 = sin giro en curso) */
  private inGrow = 0;
  private spinT = 1;
  private t = 0;
  private alpha = 0;
  private beatPhase = 0;
  private ripples: Ripple[] = [];
  /** último estado con el círculo activo: al desaparecer se sigue dibujando ahí mientras se expande y se apaga (FADE_S) */
  private last: LobState | null = null;
  private lastInside = false;
  private lastReady = false;
  private lastShowVTips = false;

  constructor(scene: Phaser.Scene) {
    // justo encima del suelo de la cancha (la cancha horneada está en -10; la mira de saque en 0.8)
    this.g = scene.add.graphics().setDepth(0.9);
    if (scene.textures.exists(LOB_TARGET.blue) && scene.textures.exists(LOB_TARGET.gold)) {
      const anim = `${LOB_TARGET.blue}-loop`;
      if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(LOB_TARGET.blue, { start: 0, end: LOB_TARGET.frames - 1 }), frameRate: LOB_TARGET.fps, repeat: -1 });
      const oy = LOB_TARGET.ringCy / LOB_TARGET.frame;
      this.sprite = scene.add.sprite(0, 0, LOB_TARGET.blue, 0).setOrigin(0.5, oy).setDepth(0.9).setVisible(false);
      this.sprite.play(anim);
      this.goldSprite = scene.add.sprite(0, 0, LOB_TARGET.gold, 0).setOrigin(0.5, oy).setDepth(0.9).setVisible(false);

    }
  }

  /** (26-11-2026, usuario) tutorial: el círculo por encima del oscurecido (true) o en el suelo de la cancha (false) */
  setOnTop(on: boolean) {
    const depth = on ? 5605 : 0.9;
    this.g.setDepth(depth);
    this.sprite?.setDepth(depth);
    this.goldSprite?.setDepth(depth);
    for (const tip of this.vTips) tip.setDepth(depth + 0.02);
  }

  /** Dibuja el círculo. `inside`: el receptor está dentro; `ready`: además puede armar el potenciado. */
  render(dt: number, st: LobState, inside: boolean, ready: boolean, showVTips = true) {
    this.t += dt;
    const show = st.active;
    // (09-12-2026, usuario) al desaparecer (p. ej. al despegar el SUPER SMASH) el círculo ya no se apaga de golpe: se EXPANDE mientras se desvanece
    if (show) {
      this.last = st;
      this.lastInside = inside;
      this.lastReady = ready;
      this.lastShowVTips = showVTips;
    } else if (this.last && this.alpha > 0) {
      st = this.last;
      inside = this.lastInside;
      ready = this.lastReady;
      showVTips = this.lastShowVTips;
    }
    this.alpha = Phaser.Math.Clamp(this.alpha + (show ? dt * 6 : -dt / (this.sprite ? SHEET.outS : FADE_S)), 0, 1);
    if (show) this.appearK = Math.min(1, this.appearK + dt / APPEAR.s);
    this.g.clear();
    if (this.alpha <= 0) {
      this.sprite?.setVisible(false);
      this.goldSprite?.setVisible(false);
      for (const tip of this.vTips) tip.setVisible(false);
      this.goldK = 0;
      this.appearK = 0;
      this.last = null;
      this.wasInside = false;
      this.inGrow = 0;
      this.spinT = 1;
      this.ripples.length = 0;
      return;
    }
    const out = !st.inCourt && !LOB_SMASH.allowOutLob;
    const color = out ? COL.out : ready ? COL.ready : COL.neutral;
    // (21-11-2026, usuario) SIEMPRE EL MISMO círculo: al entrar alguien, ese mismo círculo da UN GIRO (las marcas) y se agranda un poco
    // (hasta que sale o salta: entonces se desvanece). Ya no sale otro círculo (antes: anillo interior azul y una onda dorada al abrirse la ventana)
    if (inside && !this.wasInside) this.spinT = 0;
    this.wasInside = inside;
    this.spinT = Math.min(1, this.spinT + dt / ENTER.spinS);
    this.inGrow = Phaser.Math.Clamp(this.inGrow + (inside ? dt / ENTER.growS : -dt / ENTER.shrinkS), 0, 1);
    const spread = show ? 0 : Phaser.Math.Easing.Cubic.Out(1 - this.alpha); // 0 → 1 mientras se apaga
    const grow = APPEAR.from + (1 - APPEAR.from) * Phaser.Math.Easing.Cubic.Out(this.appearK); // entrada: de chico a su tamaño
    const R = LOB_SMASH.radius * grow * (1 + ENTER.grow * Phaser.Math.Easing.Back.Out(this.inGrow)) * (1 + EXPAND * spread);
    const turn = Phaser.Math.Easing.Cubic.InOut(this.spinT) * Math.PI * 2;
    const a = this.alpha;

    // --- latido: doble pulso por periodo; cada latido lanza una onda
    const beat = ready ? BEAT.ready : BEAT.neutral;
    const prev = this.beatPhase;
    this.beatPhase = (this.beatPhase + dt / beat.period) % 1;
    if (this.beatPhase < prev && show) this.ripples.push({ age: 0, color });
    const u = this.beatPhase;
    const pulse = Math.exp(-(((u - 0.06) / 0.07) ** 2)) + 0.55 * Math.exp(-(((u - 0.3) / 0.07) ** 2));
    const k = 1 + beat.amp * pulse;

    if (this.sprite && this.goldSprite) {
      // (10-12-2026, usuario) con la hoja: azul mientras cae; DORADO y un poco más grande con alguien parado dentro; al saltar se agranda y se apaga
      // (dorado); si nadie se paró, se achica hasta desaparecer (azul). Fuera de la cancha: rojo (la dorada teñida)
      const jumped = !show && inside;
      this.goldK = Phaser.Math.Clamp(this.goldK + ((inside || out) ? dt : -dt) / SHEET.goldS, 0, 1);
      const fade = show ? 0 : 1 - this.alpha; // 0 → 1 mientras desaparece
      let s = (1 + SHEET.grow * Phaser.Math.Easing.Back.Out(this.inGrow)) / (1 + ENTER.grow * Phaser.Math.Easing.Back.Out(this.inGrow)); // la hoja crece SHEET.grow (no ENTER.grow)
      s /= 1 + EXPAND * spread; // la expansión del dibujo no se aplica: la hoja hace la suya
      if (!show) s *= jumped ? 1 + SHEET.jumpGrow * Phaser.Math.Easing.Cubic.Out(fade) : 1 - Phaser.Math.Easing.Cubic.In(fade);
      const r = R * s;
      // ancho del aro proyectado al suelo (misma métrica que el dibujo: el lateral pesa 1,25); la hoja ya está en perspectiva: escala PAREJA, sin estirar
      const center = project(st.x, st.y);
      const west = project(st.x, st.y - r / 1.25);
      const east = project(st.x, st.y + r / 1.25);
      const sx = Math.abs(east.sx - west.sx) / LOB_TARGET.ringW;
      const sy = sx;
      const blueA = a * (1 - this.goldK);
      this.sprite.setVisible(blueA > 0.01).setPosition(center.sx, center.sy).setScale(sx, sy).setAlpha(blueA);
      const frame = this.sprite.anims.currentFrame?.index ?? 1;
      this.goldSprite
        .setVisible(this.goldK > 0.01)
        .setFrame(frame - 1)
        .setPosition(center.sx, center.sy)
        .setScale(sx, sy)
        .setAlpha(a * this.goldK);
      if (out) this.goldSprite.setTint(COL.out);
      else this.goldSprite.clearTint();
      void showVTips; // (10-12-2026, usuario) sin puntas V: el círculo tal cual
      return;
    }

    // (09-12-2026, usuario: "tiene mucho detalle, que no llame tanto la atención") versión SIMPLE: sin ondas, sin las 4 marcas que giran y con menos capas;
    // queda un disco suave, un anillo limpio que late y el centro. El latido y el giro de entrada se notan en el anillo
    void turn;
    // --- disco suave (dos capas)
    const fillA = (inside ? 0.08 : 0.05) * (1 + 0.5 * pulse);
    for (const f of [1, 0.6]) this.g.fillStyle(color, fillA * a).fillPoints(this.ring(st.x, st.y, R * f * k, 32), true);

    // --- anillo: halo fino + línea de color
    const main = this.ring(st.x, st.y, R * k);
    this.g.lineStyle(7, color, (0.1 + 0.1 * pulse) * a).strokePoints(main, true, true);
    this.g.lineStyle(3, color, 0.9 * a).strokePoints(main, true, true);

    // --- centro
    const c = project(st.x, st.y);
    this.g.fillStyle(color, 0.45 * a).fillEllipse(c.sx, c.sy, 14 * c.s * k, 6 * c.s * k);
  }
  hide() {
    this.alpha = 0;
    this.last = null;
    this.lastShowVTips = false;
    this.g.clear();
    this.sprite?.setVisible(false);
    this.goldSprite?.setVisible(false);
    for (const tip of this.vTips) tip.setVisible(false);
    this.goldK = 0;
    this.appearK = 0;
    this.wasInside = false;
    this.inGrow = 0;
    this.spinT = 1;
    this.ripples.length = 0;
  }

  /** Círculo de cancha proyectado a pantalla. */
  private ring(x: number, y: number, r: number, n = 40) {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < n; i++) pts.push(this.pt(x, y, r, (i / n) * Math.PI * 2));
    return pts;
  }

  private pt(x: number, y: number, r: number, a: number) {
    const p = project(x + Math.cos(a) * r, y + (Math.sin(a) * r) / 1.25);
    return new Phaser.Math.Vector2(p.sx, p.sy);
  }

}

/**
 * Efectos del SMASH POTENCIADO (además de los del SMASH normal): destello dorado + azul, ondas dobles
 * y un leve "zoom" de cámara. Sin textos grandes.
 */
/** (08-12-2026, usuario) hoja del IMPACTO del SUPER SMASH (assets/fx/super-smash-impacto.webp): 8 cuadros de 384 (4 × 2) sobre negro, sumada como luz (ADD) */
const SS_FX = { key: 'fx-super-smash', file: 'assets/fx/super-smash-impacto.webp', frame: 384, frames: 8, fps: 20, scale: 1.1 }; // 8 cuadros a 20 = 0,4 s (lo que duraba el de antes)

/** Carga la hoja del impacto (MatchScene.preload). */
export function queueSuperSmashFx(load: Phaser.Loader.LoaderPlugin) {
  if (!load.textureManager.exists(SS_FX.key)) load.spritesheet(SS_FX.key, SS_FX.file, { frameWidth: SS_FX.frame, frameHeight: SS_FX.frame });
}

export function superSmashFx(scene: Phaser.Scene, sx: number, sy: number) {
  // (08-12-2026, usuario) IMPACTO del SUPER SMASH: un solo sprite animado (estallido, aro de choque, chispas y humo); el temblor lo pone quien
  // llama. Vale para el tuyo, el del bot y el del rival online (los tres llaman aquí). Sin la hoja, el dibujo de antes (aros y destello)
  if (scene.textures.exists(SS_FX.key)) {
    const anim = `${SS_FX.key}-play`;
    if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(SS_FX.key, { start: 0, end: SS_FX.frames - 1 }), frameRate: SS_FX.fps, repeat: 0 });
    const sp = scene.add.sprite(sx, sy, SS_FX.key, 0).setDepth(3601).setScale(SS_FX.scale).setBlendMode(Phaser.BlendModes.ADD);
    sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
    sp.play(anim);
    scene.cameras.main.flash(140, 255, 220, 120);
    return;
  }
  for (const [col, delay, size] of [
    [0xffc42e, 0, 5],
    [0x3a8bff, 70, 6.5],
  ] as const) {
    const ring = scene.add.circle(sx, sy, 16, 0xffffff, 0).setStrokeStyle(7, col, 1).setDepth(3600).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: ring, scale: size, alpha: 0, delay, duration: 420, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }
  const core = scene.add.circle(sx, sy, 26, 0xfff1b8, 0.9).setDepth(3601).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: core, scale: 2.6, alpha: 0, duration: 260, onComplete: () => core.destroy() });
  scene.cameras.main.flash(140, 255, 220, 120);
}
