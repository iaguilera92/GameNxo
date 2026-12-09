import Phaser from 'phaser';
import type { ChargeFxId } from '../domain/chargeFx';

/**
 * Efectos de CARGA con sprites (fuego, energía, tulipán, rayo, sombra y viento): el aro del suelo que se ve bajo el jugador mientras mantiene
 * la carga de un golpe. Las hojas salen de tools/build-charge-fx.mjs (10 frames en 5 columnas x 2 filas: nace → crece →
 * máximo → se disipa); el aro de cada frame queda en el mismo sitio (ancla = pies del jugador).
 *
 *   carga 0..1   avanza por los frames 0..5 (el efecto crece con la potencia)
 *   carga 100 %  late entre los frames 5, 6, 5, 4 (el máximo)
 *   al soltar    se disipa con los frames 7..9 (o se apaga rápido si apenas había carga)
 * Estructura NUEVA (09-12-2026, hoy solo TIEMPO; campo 'loop' de CHARGE_ART): hoja de 8 cuadros (4 x 2) que SIEMPRE se anima en bucle y crece de x'start' al doble
 * mientras sube la carga (en el máximo se queda ahí y sigue girando); al soltar se desvanece sin frames de salida. Los demás efectos siguen con los 10 cuadros de arriba.
 * El clásico (aro y brillo por código) sigue en MatchScene / fx/shotFx.ts.
 */
export type SpriteChargeFx = Exclude<ChargeFxId, 'classic'>;

interface Art {
  key: string;
  file: string;
  /** celda de la hoja (px) */
  cw: number;
  ch: number;
  /** altura del ancla (centro del aro) dentro de la celda, 0..1 */
  anchorFy: number;
  /** ancho del aro respecto al ancho de la celda */
  ringFill: number;
  /** llamas, energía y rayos suman luz; los pétalos se pintan normales */
  additive: boolean;
  /**
   * Estructura NUEVA (09-12-2026): hoja de 'frames' cuadros (4 × 2) que gira en bucle a 'fps' desde que empieza la carga y crece de x'start' a x'start' * (1 + 'grow')
   * con la carga ('grow' 1 = el doble); al soltar se desvanece en 'outS' s. Sin 'loop' = estructura vieja de 10 cuadros (nace, crece, máximo, se disipa).
   * Hoja nueva = python tools/build-charge-sheet.py + estos datos; no hace falta tocar el código.
   */
  loop?: { frames: number; fps: number; start: number; grow: number; outS: number };
}

/** valores que imprime tools/build-charge-fx.mjs */
export const CHARGE_ART: Record<SpriteChargeFx, Art> = {
  // (09-12-2026, usuario, optimización de peso) TODAS las hojas nuevas bajadas de cuadros de 480 a 360 de ancho, WebP calidad 85 (6,5 MB -> 3,7 MB y
  // ~44 % menos memoria): el aro se ve a ~200 px en el teléfono, 360 sobra. Las de 480 en _temp/respaldo_oficial/cargando/hojas-480-q92/.
  // Hoja nueva: build-charge-sheet.py <id> ... --fw 360 (calidad 85 por defecto). Las notas "--fw 480" / "cuadros 480 x N" de abajo son de antes.
  // Fuego actualizado (22-11-2026): valores recalculados desde charge-fire.png.
  // (09-12-2026, usuario) FUEGO rehecho con la estructura nueva y más HD: art/cargando/cargando-fire.png (8 cuadros 2 x 4 sobre negro, 1024 x 1536) ->
  // py tools/build-charge-sheet.py fire --bg black --cols 2 --rows 4 --fw 480 (cuadros 480 x 363; la hoja de 10 cuadros en _temp/respaldo_oficial/cargando/)
  fire: { key: 'charge-fire', file: 'assets/charge-fire.webp', cw: 360, ch: 272, anchorFy: 0.774, ringFill: 0.9, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  // (09-12-2026, usuario) TODOS rehechos como el FUEGO (Codex): art/cargando/cargando-<id>.png, 8 cuadros 2 x 4 de 1024 x 1536, sobre NEGRO (tulipán y sombra
  // sobre verde, se pintan normales) -> py tools/build-charge-sheet.py <id> --bg black|green --cols 2 --rows 4 --fw 480. anchorFy / ringFill medidos con el
  // centro del hueco del aro (+0,017, la misma corrección que el fuego aprobado). Las tiras de 10 cuadros, en _temp/respaldo_oficial/cargando/*-anterior.webp
  energy: { key: 'charge-energy', file: 'assets/charge-energy.webp', cw: 360, ch: 234, anchorFy: 0.746, ringFill: 0.89, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  hielo: { key: 'charge-hielo', file: 'assets/charge-hielo.webp', cw: 360, ch: 251, anchorFy: 0.781, ringFill: 0.89, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  light: { key: 'charge-light', file: 'assets/charge-light.webp', cw: 360, ch: 263, anchorFy: 0.796, ringFill: 0.89, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  wild: { key: 'charge-wild', file: 'assets/charge-wild.webp', cw: 360, ch: 229, anchorFy: 0.781, ringFill: 0.91, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  luz: { key: 'charge-luz', file: 'assets/charge-luz.webp', cw: 360, ch: 262, anchorFy: 0.808, ringFill: 0.88, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  glitch: { key: 'charge-glitch', file: 'assets/charge-glitch.webp', cw: 360, ch: 199, anchorFy: 0.755, ringFill: 0.9, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  tulip: { key: 'charge-tulip', file: 'assets/charge-tulip.webp', cw: 360, ch: 252, anchorFy: 0.833, ringFill: 0.94, additive: false, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  shadow: { key: 'charge-shadow', file: 'assets/charge-shadow.webp', cw: 360, ch: 257, anchorFy: 0.833, ringFill: 0.93, additive: false, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  pulso: { key: 'charge-pulso', file: 'assets/charge-pulso.webp', cw: 360, ch: 130, anchorFy: 0.616, ringFill: 0.9, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  // (09-12-2026, usuario) TIEMPO rehecho (Codex) con el formato nuevo: 2 x 4 sobre negro, cuadros 480 x 361; anchorFy medido con el centro de las bandas del aro
  // calibrado con el fuego aprobado (+0,044). La hoja 4 x 2 anterior en _temp/respaldo_oficial/cargando/charge-time-4x2-anterior.webp
  // (09-12-2026, usuario) LEGENDARIOS nuevos (Codex, 2 x 4; cada fila venía más arriba: alineadas en la fuente). VOLCÁN sobre verde (rocas oscuras: sin suma de luz)
  // (09-12-2026, usuario) ARENA (épico, Codex 2 x 4 sobre verde; fila 3 bajada 17 px en la fuente)
  arena: { key: 'charge-arena', file: 'assets/charge-arena.webp', cw: 360, ch: 224, anchorFy: 0.764, ringFill: 0.96, additive: false, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  volcan: { key: 'charge-volcan', file: 'assets/charge-volcan.webp', cw: 360, ch: 238, anchorFy: 0.791, ringFill: 0.88, additive: false, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  galaxia: { key: 'charge-galaxia', file: 'assets/charge-galaxia.webp', cw: 360, ch: 223, anchorFy: 0.757, ringFill: 0.9, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } },
  time: { key: 'charge-time', file: 'assets/charge-time.webp', cw: 360, ch: 271, anchorFy: 0.789, ringFill: 0.9, additive: true, loop: { frames: 8, fps: 8, start: 0.8, grow: 0.25, outS: 0.25 } }, // (09-12-2026, usuario) crece menos: x1,25 (antes al doble)
};

/** Ancho del aro en pantalla (px) a escala 1 de perspectiva: el del aro clásico (120 px) a carga máxima. */
const RING_W = 140;
/**
 * (09-12-2026, usuario) con la pose de carga de la DERECHA (forehand-power, hoja golpes-3) el aro va un poco a la izquierda (fracción del ancho del aro);
 * con el revés (backhand-power, golpes-4) queda centrado. Lo usan el partido (jugador) y EN ACCIÓN (PERSONALIZAR y Tienda).
 */
export const CHARGE_FOREHAND_DX = -0.1;
const PEAK = [5, 6, 5, 4];
const OUT = [7, 8, 9];

export const isSpriteCharge = (id: ChargeFxId): id is SpriteChargeFx => id !== 'classic';

/** Carga las hojas de los efectos pedidos (solo los que se van a ver en el partido). */
export function queueChargeFxArt(load: Phaser.Loader.LoaderPlugin, ids: ChargeFxId[]) {
  for (const id of new Set(ids)) {
    if (!isSpriteCharge(id)) continue;
    const a = CHARGE_ART[id];
    if (!load.textureManager.exists(a.key)) load.spritesheet(a.key, a.file, { frameWidth: a.cw, frameHeight: a.ch });
  }
}

/** ¿Está cargada la hoja de este efecto? (si no, se usa el clásico) */
export const chargeFxReady = (scene: Phaser.Scene, id: ChargeFxId) => isSpriteCharge(id) && scene.textures.exists(CHARGE_ART[id].key);

/**
 * Vista previa de un efecto de carga (Personalización y Tienda) con el centro del aro en (x, y); `size` = ancho de la
 * celda. El clásico es el aro dibujado; los demás repiten sus frames de crecimiento y máximo (la animación se detiene
 * sola cuando se destruye el objeto).
 */
export function chargePreview(scene: Phaser.Scene, id: ChargeFxId, x: number, y: number, size: number): Phaser.GameObjects.GameObject {
  if (chargeFxReady(scene, id) && isSpriteCharge(id)) {
    const a = CHARGE_ART[id];
    const lp = a.loop;
    const img = scene.add.image(x, y, a.key, lp ? 0 : 3).setOrigin(0.5, a.anchorFy).setScale(size / a.cw);
    if (a.additive) img.setBlendMode(Phaser.BlendModes.ADD);
    const seq = lp ? Array.from({ length: lp.frames }, (_, k) => k) : [2, 3, 4, 5, 6, 5, 4, 3];
    let i = 0;
    const ev = scene.time.addEvent({ delay: 110, loop: true, callback: () => {
      if (!img.active) return;
      img.setFrame(seq[i % seq.length]);
      // estructura nueva: gira sin parar y crece despacio (de 0,75 a 1) como en la carga; luego vuelve a empezar
      if (lp) img.setScale((size / a.cw) * (0.75 + 0.25 * ((i % 24) / 23)));
      i++;
    } });
    img.once(Phaser.GameObjects.Events.DESTROY, () => ev.remove(false));
    return img;
  }
  // clásico: el aro azul del juego
  const g = scene.add.graphics({ x, y });
  const w = size * 0.7;
  g.fillStyle(0x6ec1ff, 0.22).fillEllipse(0, 0, w, w * 0.34);
  g.lineStyle(5, 0xd6f0ff, 0.95).strokeEllipse(0, 0, w, w * 0.34);
  g.lineStyle(2, 0x6ec1ff, 0.6).strokeEllipse(0, 0, w * 1.12, w * 0.4);
  const tw = scene.tweens.add({ targets: g, alpha: { from: 0.65, to: 1 }, duration: 520, yoyo: true, repeat: -1 });
  g.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
  return g;
}

export class ChargeSpriteFx {
  private img: Phaser.GameObjects.Image;
  private id: SpriteChargeFx | null = null;
  /** carga actual (0..1); null = no se está cargando */
  private value: number | null = null;
  private t = 0;
  /** disipándose: tiempo desde que se soltó (null = no) */
  private outT: number | null = null;
  /** TIEMPO: carga suavizada (0..1) que lo hace crecer */
  private grow = 0;

  constructor(scene: Phaser.Scene) {
    this.img = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
  }

  /** Cambia el efecto (se reinicia). */
  use(id: SpriteChargeFx) {
    if (this.id === id) return;
    this.id = id;
    const a = CHARGE_ART[id];
    this.img.setTexture(a.key, 0).setOrigin(0.5, a.anchorFy).setBlendMode(a.additive ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    this.reset();
  }

  /** Carga en curso (0..1) o `null` al soltar / cancelar. */
  setCharge(v: number | null) {
    if (v === null) {
      if (this.value !== null) {
        // se disipa solo si ya se veía algo; con muy poca carga se apaga de golpe
        if (this.value > 0.25) {
          this.outT = 0;
          this.value = null;
        } else this.reset();
      }
      return;
    }
    if (this.value === null) this.reset();
    this.value = v;
    this.outT = null;
  }

  private reset() {
    this.dxK = 0;
    this.t = 0;
    this.grow = 0;
    this.outT = null;
    this.value = null;
    this.img.setVisible(false);
  }

  /** Se llama en cada fotograma. (x, y) = pies del jugador en pantalla; `s` = escala de perspectiva. */
  /** corrimiento horizontal actual (fracción del ancho del aro), suavizado */
  private dxK = 0;
  /** `dxK`: corrimiento deseado (CHARGE_FOREHAND_DX con la pose de la derecha); sin pasarlo se conserva el último (al soltar se disipa donde estaba) */
  render(dt: number, x: number, y: number, s: number, depth: number, dxK?: number) {
    if (dxK !== undefined) this.dxK = this.t === 0 ? dxK : this.dxK + (dxK - this.dxK) * Math.min(1, dt * 12);
    const id = this.id;
    if (!id) return;
    this.t += dt;
    const a = CHARGE_ART[id];
    const lp = a.loop;
    let frame: number;
    let alpha = 1;
    let scaleBoost = 1;
    if (this.value !== null) {
      if (lp) {
        // estructura nueva: no se detiene nunca; crece de start a start * (1 + grow) con la carga (suavizado: crece despacio, sin saltos)
        frame = Math.floor(this.t * lp.fps) % lp.frames;
        this.grow += (Math.max(0, Math.min(1, this.value)) - this.grow) * Math.min(1, dt * 4);
        scaleBoost = lp.start * (1 + lp.grow * this.grow);
      } else {
        frame = this.value >= 1 ? PEAK[Math.floor(this.t * 12) % PEAK.length] : Math.min(5, Math.floor(this.value * 5.999));
      }
    } else if (this.outT !== null && lp) {
      // estructura nueva: sin frames de salida; sigue girando y se desvanece
      this.outT += dt;
      if (this.outT >= lp.outS) {
        this.outT = null;
        this.img.setVisible(false);
        return;
      }
      frame = Math.floor(this.t * lp.fps) % lp.frames;
      alpha = 1 - this.outT / lp.outS;
      scaleBoost = lp.start * (1 + lp.grow * this.grow);
    } else if (this.outT !== null) {
      this.outT += dt;
      const i = Math.floor(this.outT * 20);
      if (i >= OUT.length) {
        this.outT = null;
        this.img.setVisible(false);
        return;
      }
      frame = OUT[i];
      alpha = 1 - (i / OUT.length) * 0.4;
    } else {
      if (this.img.visible) this.img.setVisible(false);
      return;
    }
    const w = (RING_W * s) / a.ringFill;
    this.img
      .setVisible(true)
      .setFrame(frame)
      .setPosition(x + this.dxK * RING_W * s, y)
      .setScale((w / a.cw) * scaleBoost)
      .setAlpha(alpha)
      .setDepth(depth - 0.8);
  }

  /** ¿Se está dibujando algo? */
  get active() {
    return this.img.visible;
  }

  hide() {
    this.reset();
  }

  destroy() {
    this.img.destroy();
  }
}
