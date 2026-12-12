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
const ENTER = { spinS: 0.6, growS: 0.35, shrinkS: 0.3, grow: 0.16 };
/** Al desaparecer: dura FADE_S y se agranda hasta (1 + EXPAND) veces su radio */
const FADE_S = 0.4;
const EXPAND = 0.9;

export class LobMarker {
  private g: Phaser.GameObjects.Graphics;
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

  constructor(scene: Phaser.Scene) {
    // justo encima del suelo de la cancha (la cancha horneada está en -10; la mira de saque en 0.8)
    this.g = scene.add.graphics().setDepth(0.9);
  }

  /** (26-11-2026, usuario) tutorial: el círculo por encima del oscurecido (true) o en el suelo de la cancha (false) */
  setOnTop(on: boolean) {
    this.g.setDepth(on ? 5605 : 0.9);
  }

  /** Dibuja el círculo. `inside`: el receptor está dentro; `ready`: además puede armar el potenciado. */
  render(dt: number, st: LobState, inside: boolean, ready: boolean) {
    this.t += dt;
    const show = st.active;
    // (09-12-2026, usuario) al desaparecer (p. ej. al despegar el SUPER SMASH) el círculo ya no se apaga de golpe: se EXPANDE mientras se desvanece
    if (show) {
      this.last = st;
      this.lastInside = inside;
      this.lastReady = ready;
    } else if (this.last && this.alpha > 0) {
      st = this.last;
      inside = this.lastInside;
      ready = this.lastReady;
    }
    this.alpha = Phaser.Math.Clamp(this.alpha + (show ? dt * 6 : -dt / FADE_S), 0, 1);
    this.g.clear();
    if (this.alpha <= 0) {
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
    const R = LOB_SMASH.radius * (1 + ENTER.grow * Phaser.Math.Easing.Back.Out(this.inGrow)) * (1 + EXPAND * spread);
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

    // --- ondas (detrás de todo)
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += dt;
      const life = 0.75;
      if (rp.age >= life) {
        this.ripples.splice(i, 1);
        continue;
      }
      const f = rp.age / life;
      const pts = this.ring(st.x, st.y, R * (1 + 0.7 * Phaser.Math.Easing.Cubic.Out(f)));
      this.g.lineStyle(4 * (1 - f) + 1, rp.color, 0.6 * (1 - f) * a).strokePoints(pts, true, true);
    }

    // --- base oscura muy suave (contraste sobre pista clara u oscura)
    this.g.fillStyle(0x000000, 0.14 * a).fillPoints(this.ring(st.x, st.y, R * 1.06 * k, 32), true);
    // --- disco: degradado radial (capas concéntricas)
    const fillA = (inside ? 0.1 : 0.065) * (1 + 0.6 * pulse);
    for (const f of [1, 0.78, 0.56, 0.34]) this.g.fillStyle(color, fillA * a).fillPoints(this.ring(st.x, st.y, R * f * k, 32), true);

    // --- anillo neón: halo ancho + línea de color + filo blanco
    const main = this.ring(st.x, st.y, R * k);
    this.g.lineStyle(14, color, (0.1 + 0.12 * pulse) * a).strokePoints(main, true, true);
    this.g.lineStyle(7, color, (0.25 + 0.15 * pulse) * a).strokePoints(main, true, true);
    this.g.lineStyle(3.5, color, a).strokePoints(main, true, true);
    this.g.lineStyle(1.4, 0xffffff, (0.55 + 0.35 * pulse) * a).strokePoints(main, true, true);

    // --- 4 marcas de mira que giran por fuera del anillo
    const spin = this.t * (ready ? 2.4 : 1.1) + turn;
    for (let i = 0; i < 4; i++) {
      const a0 = spin + (i * Math.PI) / 2;
      const arc = this.arc(st.x, st.y, R * 1.2 * k, a0 - 0.32, a0 + 0.32);
      this.g.lineStyle(4, color, 0.85 * a).strokePoints(arc, false, false);
    }

    // --- centro
    const c = project(st.x, st.y);
    this.g.fillStyle(color, 0.5 * a).fillEllipse(c.sx, c.sy, 20 * c.s * k, 9 * c.s * k);
    this.g.fillStyle(0xffffff, 0.95 * a).fillEllipse(c.sx, c.sy, 9 * c.s, 4 * c.s);
  }

  hide() {
    this.alpha = 0;
    this.last = null;
    this.g.clear();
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

  /** Arco abierto de cancha proyectado (a0..a1 en radianes, n+1 puntos). */
  private arc(x: number, y: number, r: number, a0: number, a1: number, n = 8) {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= n; i++) pts.push(this.pt(x, y, r, a0 + ((a1 - a0) * i) / n));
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
