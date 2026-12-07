import Phaser from 'phaser';
import { COMBO } from '../logic/Combo';

/** Barra silenciosa del Combo: solo se ve mientras se carga; al completarse su energía viaja al personaje. */
export class ComboHud {
  private readonly bar: Phaser.GameObjects.Graphics;
  /** Valor dibujado: llega de a poco al valor lógico de energía. */
  private visualEnergy = 0;
  private fillTween?: Phaser.Tweens.Tween;
  private completeTween?: Phaser.Tweens.Tween;
  private visible = true;
  private absorbing = false;
  private absorbToken = 0;
  private absorbCalls: Phaser.Time.TimerEvent[] = [];
  private absorbTweens: Phaser.Tweens.Tween[] = [];
  private absorbOrbs: Phaser.GameObjects.Container[] = [];
  private absorbOnArrive?: (i: number) => void;
  private absorbOnDone?: () => void;
  /** 0..1: brillo pulsante del estado listo (100 %). */
  private readyPulse = 0;
  private x = 0;
  private y = 0;
  private w = 270;

  /** (02-12-2026, usuario) el relleno toma el color de la PASIVA del personaje (claro arriba, el color al medio, oscuro abajo) */
  private fillTop: number;
  private fillMid: number;
  private fillBottom: number;

  constructor(private scene: Phaser.Scene, color = 0x45d9ff) {
    const mix = (c: number, to: number, k: number) => {
      const ch = (sh: number) => Math.round(((c >> sh) & 255) + ((((to >> sh) & 255) - ((c >> sh) & 255)) * k));
      return (ch(16) << 16) | (ch(8) << 8) | ch(0);
    };
    this.fillTop = mix(color, 0xffffff, 0.6);
    this.fillMid = color;
    this.fillBottom = mix(color, 0x000000, 0.45);
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(5520);
    this.layout(scene.scale.width, scene.scale.height);
  }

  layout(W: number, H: number) {
    // Alineada al borde exterior del DEFENSIVO y a los tres aros del ESPECIAL/ULTI.
    // La ULTI sobresale más a la derecha que el disco normal, por eso la barra no
    // puede terminar en el borde de su cara central.
    this.homeX = W - 296;
    this.homeY = H - 36; // altura intermedia: separada del DEFENSIVO, sin quedar demasiado arriba
    this.w = 267;
    if (!this.away) {
      this.x = this.homeX;
      this.y = this.homeY;
    }
    this.draw();
  }

  private homeX = 0;
  private homeY = 0;
  private away = false;
  private moveTween?: Phaser.Tweens.Tween;
  private big = 1;

  /** (02-12-2026, usuario) tutorial nivel 9: la barra se muestra centrada en (cx, cy), fuera de su lugar */
  presentAt(cx: number, cy: number) {
    this.moveTween?.stop();
    this.away = true;
    this.x = cx - this.w / 2;
    this.y = cy;
    this.big = 2.3;
    this.draw();
  }

  /** (02-12-2026, usuario) vuelve (se traslada) a su lugar de siempre, bajo los botones, en `ms` */
  flyHome(ms: number) {
    this.moveTween?.stop();
    this.moveTween = this.scene.tweens.add({
      targets: this,
      x: this.homeX,
      y: this.homeY,
      big: 1,
      duration: ms,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.draw(),
      onComplete: () => {
        this.away = false;
        this.moveTween = undefined;
        this.draw();
      },
    });
  }

  /** (02-12-2026) por encima del oscuro del tutorial (nivel 9, P1) o en su lugar de siempre (5520) */
  setDepth(d: number) {
    if (this.bar.depth !== d) this.bar.setDepth(d);
  }

  setVisible(on: boolean) {
    if (this.visible === on) return;
    this.visible = on;
    this.bar.setVisible(on);
    if (on) this.draw();
  }

  setEnergy(energy: number, onComplete?: () => void) {
    const target = Math.max(0, Math.min(COMBO.max, energy));
    this.fillTween?.stop();
    this.completeTween?.stop();
    if (target < COMBO.max) this.stopReadyPulse();
    this.fillTween = undefined;
    this.completeTween = undefined;
    this.readyPulse = 0;
    // Al vaciarse debe responder al instante; al cargarse, cada ganancia se ve recorrer la barra.
    if (target <= this.visualEnergy) {
      this.visualEnergy = target;
      this.draw();
      onComplete?.();
      return;
    }
    const gained = target - this.visualEnergy;
    this.fillTween = this.scene.tweens.add({
      targets: this,
      visualEnergy: target,
      duration: Math.round(220 + gained * 13),
      ease: 'Sine.easeOut',
      onUpdate: () => this.draw(),
      onComplete: () => {
        this.fillTween = undefined;
        if (target >= COMBO.max) this.startReadyPulse();
        onComplete?.();
      },
    });
  }

  /**
   * Fija la barra en el máximo sin esperar al tween de carga.
   *
   * La escena puede pausar su reloj durante un especial/super smash; en ese
   * caso el tween no debe impedir que el combo pase a estado utilizable.
   * La transferencia al personaje seguirá teniendo su propia animación.
   */
  completeEnergy() {
    this.fillTween?.stop();
    this.fillTween = undefined;
    this.visualEnergy = COMBO.max;
    this.draw();
  }

  /** Breve celebración a barra llena antes de que su energía salga hacia el personaje. */
  celebrateComplete(onDone: () => void) {
    this.completeTween?.stop();
    this.stopReadyPulse();
    this.readyPulse = 0.25;
    this.completeTween = this.scene.tweens.add({
      targets: this,
      readyPulse: 1,
      duration: 180,
      ease: 'Back.easeOut',
      onUpdate: () => this.draw(),
      onComplete: () => this.scene.time.delayedCall(260, () => {
        this.completeTween = undefined;
        this.startReadyPulse();
        onDone();
      }),
    });
  }

  get isAbsorbing() { return this.absorbing; }

  /** La barra se vacía en pantalla y sus fragmentos de energía llegan visualmente al personaje. */
  absorbTo(x: number, y: number, color = 0xffe36b, onArrive?: (i: number) => void, onDone?: () => void) {
    this.completeAbsorb(false);
    const token = ++this.absorbToken;
    const initialFill = this.w * (this.visualEnergy / COMBO.max);
    const barX = this.x;
    const barY = this.y;
    this.absorbing = true;
    this.absorbOnArrive = onArrive;
    this.absorbOnDone = onDone;
    this.fillTween?.stop();
    // Se ve cómo el lleno se drena antes de ocultar la barra.
    this.scene.tweens.add({
      targets: this,
      visualEnergy: 0,
      duration: 350,
      ease: 'Quad.easeIn',
      onUpdate: () => this.draw(),
      onComplete: () => {
        if (token !== this.absorbToken) return;
        this.absorbing = false;
        this.setVisible(false);
        const done = this.absorbOnDone;
        this.absorbOnDone = undefined;
        this.absorbOnArrive = undefined;
        done?.();
      },
    });
    // El frente de vaciado viaja de derecha a izquierda: cada fragmento nace en
    // el borde que se está consumiendo, no repartido de golpe por toda la barra.
    // Una lluvia densa de orbes, con arco y destello al llegar, para que se lea
    // claramente toda la energía de la barra viajando al personaje.
    const fragments = 40;
    for (let i = 0; i < fragments; i++) {
      const tint = i % 6 === 0 ? 0xffffff : i % 4 === 0 ? 0xffef9a : color;
      const progress = i / (fragments - 1);
      // Más partículas, pero la transferencia completa mantiene su ritmo ágil.
      const call = this.scene.time.delayedCall(i * 10, () => {
        if (token !== this.absorbToken) return;
        const sx = barX + initialFill * (1 - progress);
        const sy = barY + Phaser.Math.Between(-7, 7);
        const core = this.scene.add.circle(0, 0, Phaser.Math.Between(5, 8), tint, 1).setBlendMode(Phaser.BlendModes.ADD);
        const shine = this.scene.add.star(0, 0, 4, 1.5, 7, 0xffffff, 0.95).setBlendMode(Phaser.BlendModes.ADD);
        const orb = this.scene.add.container(sx, sy, [core, shine]).setScrollFactor(0).setDepth(10000).setScale(0.35);
        this.absorbOrbs.push(orb);
        const arc = Phaser.Math.Between(42, 92);
        const side = Phaser.Math.Between(-42, 42);
        const flight = { k: 0 };
        this.absorbTweens.push(this.scene.tweens.add({ targets: orb, scale: 1, duration: 65, ease: 'Back.easeOut' }));
        this.absorbTweens.push(this.scene.tweens.add({
          targets: flight,
          k: 1,
          duration: 325,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            const k = flight.k;
            orb.setPosition(sx + (x - sx) * k + Math.sin(k * Math.PI) * side, sy + (y - sy) * k - Math.sin(k * Math.PI) * arc);
            orb.setAngle(k * 300);
          },
          onComplete: () => {
            if (token !== this.absorbToken) return;
            orb.destroy();
            const spark = this.scene.add.star(x, y, 4, 2, 10, 0xffffff, 1).setScrollFactor(0).setDepth(10001).setBlendMode(Phaser.BlendModes.ADD);
            this.scene.tweens.add({ targets: spark, scale: 2.8, alpha: 0, duration: 90, ease: 'Quad.easeOut', onComplete: () => spark.destroy() });
            this.absorbOnArrive?.(i);
          },
        }));
      });
      this.absorbCalls.push(call);
    }
  }

  /** Completa de inmediato la transferencia visual para que el COMBO se pueda usar sin esperar partículas. */
  completeAbsorb(notify = true) {
    if (!this.absorbing && !this.absorbOnDone && !this.absorbCalls.length && !this.absorbTweens.length && !this.absorbOrbs.length) return;
    this.absorbToken++;
    this.absorbCalls.forEach(c => c.destroy());
    this.absorbCalls = [];
    this.absorbTweens.forEach(t => t.stop());
    this.absorbTweens = [];
    this.absorbOrbs.forEach(o => o.destroy());
    this.absorbOrbs = [];
    this.fillTween?.stop();
    this.absorbing = false;
    this.visualEnergy = 0;
    this.setVisible(false);
    const onArrive = this.absorbOnArrive;
    const onDone = this.absorbOnDone;
    this.absorbOnArrive = undefined;
    this.absorbOnDone = undefined;
    if (notify) {
      onArrive?.(39);
      onDone?.();
    }
  }

  destroy() {
    this.completeAbsorb(false);
    this.fillTween?.stop();
    this.completeTween?.stop();
    this.readyTween?.stop();
    this.bar.destroy();
  }

  private readyTween?: Phaser.Tweens.Tween;
  /** Pulso permanente del marco dorado mientras el combo permanece listo. */
  private startReadyPulse() {
    this.readyTween?.stop();
    this.readyTween = this.scene.tweens.add({
      targets: this,
      readyPulse: { from: 0.22, to: 1 },
      duration: 720,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
      onUpdate: () => this.draw(),
    });
  }

  private stopReadyPulse() {
    this.readyTween?.stop();
    this.readyTween = undefined;
    this.readyPulse = 0;
  }

  private draw() {
    this.bar.clear();
    if (!this.visible) return;
    // (02-12-2026, usuario) `big`: más grande al presentarla en el tutorial (crece desde su centro)
    const w = this.w * this.big;
    const h = 22 * this.big; // +4 px: sigue compacta, pero se lee mejor bajo los controles.
    const x = this.x - (w - this.w) / 2;
    const y = this.y - 9 - (h - 22) / 2;
    const r = 6 * this.big;
    const k = this.visualEnergy / COMBO.max;
    const ready = k >= 1 - 1e-5;
    const pulse = ready ? this.readyPulse : 0;
    const g = this.bar;

    // Halo mínimo y marco metálico; es el único Graphics de la barra y se reutiliza.
    if (ready) {
      g.fillStyle(0xffce25, 0.08 + pulse * 0.14).fillRoundedRect(x - 8, y - 7, w + 16, h + 14, 11);
      g.lineStyle(2 + pulse * 2, 0xfff6a0, 0.25 + pulse * 0.55).strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 8);
    }
    g.fillGradientStyle(0x617586, 0x617586, 0x34485a, 0x34485a, 1, 1, 1, 1)
      .fillRoundedRect(x - 3, y - 3, w + 6, h + 6, r + 3);
    g.fillStyle(0x101923, 1).fillRoundedRect(x, y, w, h, r);

    const gap = 3;
    const inset = 3;
    const segmentW = (w - inset * 2 - gap * 9) / 10;
    const segmentH = h - inset * 2;
    for (let i = 0; i < 10; i++) {
      const sx = x + inset + i * (segmentW + gap);
      const fill = Phaser.Math.Clamp(k * 10 - i, 0, 1);
      // Segmento vacío: gris azulado profundo, separado físicamente de los demás.
      g.fillGradientStyle(0x344452, 0x344452, 0x263340, 0x263340, 1, 1, 1, 1)
        .fillRoundedRect(sx, y + inset, segmentW, segmentH, 2);
      if (fill <= 0) continue;
      const fw = segmentW * fill;
      const top = ready ? 0xfff6a0 : this.fillTop;
      const mid = ready ? 0xffce25 : this.fillMid;
      const bottom = ready ? 0xe58a00 : this.fillBottom;
      // Dos degradados verticales conservan el celeste/dorado central y la base intensa.
      const half = segmentH * 0.56;
      g.fillGradientStyle(top, top, mid, mid, 1, 1, 1, 1)
        .fillRoundedRect(sx, y + inset, fw, Math.min(half, segmentH), Math.min(2, fw / 2));
      if (segmentH > half) {
        g.fillGradientStyle(mid, mid, bottom, bottom, 1, 1, 1, 1)
          .fillRect(sx, y + inset + half, fw, segmentH - half);
      }
      // Reflejo corto superior: volumen sin ruido visual ni objetos extra.
      if (fw > 3) g.fillStyle(0xffffff, ready ? 0.42 : 0.34)
        .fillRoundedRect(sx + 1, y + inset + 1, Math.max(0, fw - 2), 2.2, 1);
    }

    const edge = ready ? 0xffce25 : 0x34485a;
    g.lineStyle(1.5 + pulse * 1.2, edge, ready ? 0.88 + pulse * 0.12 : 1)
      .strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, r + 3);
  }
}
