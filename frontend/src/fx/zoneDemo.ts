import Phaser from 'phaser';
import { Character, playerLook } from '../objects/Character';
import { nxoSpritesReady } from '../objects/NxoActor';
import { sheetFor } from '../characters/catalog';
import { HyperAura } from '../objects/HyperAura';
import { ZoneFx, zoneEyes } from './ZoneFx';
import { applyCharColor } from './CharColorFx';
import { sfx } from './sfx';
import { getProfile } from '../logic/Profile';
import { ZONE_SKINS, type ZoneSkinDef, isZoneSkin } from '../domain/zoneSkins';
import type { DemoRect, PowerDemo } from '../ui/PowerDialog';

/**
 * Demostración de un ESTILO DE ZONA (Tienda, "VER EN ACCIÓN"; 16-11-2026): tu personaje de frente, en guardia sobre un fondo oscuro, entra en
 * Zona cada pocos segundos con el destello, el aura y el rayo de los ojos de ese estilo (los mismos objetos del partido: HyperAura y ZoneFx).
 * Todo vive en un escenario (`stage`) dentro de la pantalla de la televisión: los efectos se crean con un proxy de la escena que los mete ahí.
 */
/**
 * Ajuste del ojo IZQUIERDO de la pantalla en la pose congelada de la demo respecto a ZONE_EYES (unidades del personaje): `up` sube, `dx` se suma al
 * desplazamiento (negativo = más a la izquierda). Si se cambia la pose o la hoja del reposo de frente, volver a medir con una captura ampliada.
 */
const DEMO_EYE_ADJUST: Record<string, { up: number; dx: number }> = {
  nxo: { up: 3, dx: 1 },
  mai: { up: 3, dx: -2 },
};

/**
 * (21-11-2026, usuario) NXO se muestra con el frame 4 de su ULTI (hoja nxo-rival-ulti-1, índice 3: raqueta arriba, en cuclillas). Ojo IZQUIERDO de la pantalla en esa
 * pose, medido sobre la celda de 212x174 (ojo en x 90, y 76; pies en 106, 170): up sobre los pies y dx respecto a ellos (unidades del personaje, escala 1).
 * Si cambia esa hoja, volver a medir.
 */
/**
 * (29-11-2026, usuario) TODOS los personajes como NXO: el fotograma de su ULTI de frente (hoja <pj>-front-inferno, raqueta arriba en cuclillas, antes
 * de las llamas) y el ojo IZQUIERDO de la pantalla en esa pose (unidades del personaje, ya con su escala: 150 / standHeight y PACK_SIZE de Isa 1,14).
 * Medido sobre cada celda ampliada con la misma referencia que NXO. JUN: su hoja va un fotograma adelantada (frame 2). Si cambia una hoja, volver a medir.
 */
type DemoEye = { up: number; dx: number };
const ULTI_POSE: Record<string, { frame: number; eye: DemoEye; idleEye?: DemoEye }> = {
  nxo: { frame: 3, eye: { up: 95, dx: -16 } },
  mai: { frame: 3, eye: { up: 97, dx: -20 } },
  mat: { frame: 3, eye: { up: 100, dx: -19 } },
  isa: { frame: 3, eye: { up: 107, dx: -18 } }, // (30-11-2026, usuario) re-medido: ojo en x 67, y 74 de la celda 166x172 (pies 83, 168) × 1,14
  jun: { frame: 2, eye: { up: 112, dx: -12 } },
  net: { frame: 3, eye: { up: 107, dx: -16 } },
  // ZAC: sprite 4 de su ULTI rival (frame 3). Se baja levemente desde la primera medición para que el rayo salga del centro del ojo.
  zac: { frame: 3, eye: { up: 126, dx: -8 } },
  flo: { frame: 3, eye: { up: 102, dx: -15 } },
  rin: { frame: 3, eye: { up: 98, dx: -6 } },
  // Gus levanta la raqueta en el frame 2 (índice base cero). Ojo en (74, 53), pies en (86, 160).
  gus: { frame: 2, eye: { up: 107, dx: -12 }, idleEye: { up: 124, dx: -10 } },
};
class ZoneDemo implements PowerDemo {
  /** true = el personaje se ve con el fotograma de la ULTI (ULTI_POSE) */
  private ultiPose = false;
  private readonly stage: Phaser.GameObjects.Container;
  private readonly ch: Character;
  private aura: HyperAura;
  private whiteAura?: HyperAura;
  /** la escena con `add` hacia el escenario (para rehacer el aura al cambiar de estilo) */
  private readonly st: Phaser.Scene;
  private readonly fx: ZoneFx;
  private readonly flash: Phaser.GameObjects.Rectangle;
  private active = false;
  private destroyed = false;
  private t = 0;
  private on = false;
  private readonly tick = (_t: number, delta: number) => this.frame(Math.min(0.05, delta / 1000));

  /** (29-11-2026, usuario) `intro`: la entrada en ZONA del partido (nivel 8): sin fondo ni destello, empieza en el 1.er fotograma de la ULTI */
  constructor(private readonly scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, private readonly skin: string, private look: ZoneSkinDef, private readonly intro = false, color: string = getProfile().color) {
    this.stage = scene.add.container(0, 0);
    parent.add(this.stage);
    const stage = this.stage;
    const add = new Proxy(scene.add, {
      get(target, prop) {
        const v = Reflect.get(target, prop, target) as unknown;
        if (typeof v !== 'function') return v;
        return (...args: unknown[]) => {
          const o = (v as (...a: unknown[]) => unknown).apply(target, args);
          if (o instanceof Phaser.GameObjects.GameObject) stage.add(o);
          return o;
        };
      },
    });
    const st = { add, make: scene.make, tweens: scene.tweens, textures: scene.textures, time: scene.time } as unknown as Phaser.Scene;
    this.st = st;
    // fondo: noche con un suelo de cancha que se pierde
    const bg = scene.add.graphics().setVisible(!intro);
    bg.fillStyle(0x070d22, 1).fillRect(outer.x, outer.y, outer.w, outer.h);
    bg.fillStyle(0x12306e, 0.55).fillEllipse(inner.x + inner.w / 2, inner.y + inner.h * 0.9, inner.w * 0.9, inner.h * 0.28);
    bg.lineStyle(3, 0xffffff, 0.12).lineBetween(inner.x + inner.w * 0.1, inner.y + inner.h * 0.82, inner.x + inner.w * 0.9, inner.y + inner.h * 0.82);
    stage.add(bg);
    // tu personaje, de frente, grande y centrado
    const k = (inner.h * 0.78) / 150;
    // No dibujar el mono vectorial antiguo cuando no hay sprites frontales para este personaje.
    const spriteId = sheetFor(skin, 'front');
    this.ch = new Character(scene, inner.x + inner.w / 2, inner.y + inner.h * 0.9, playerLook(skin), 'front').setScale(k);
    if (!spriteId || !nxoSpritesReady(scene, spriteId)) this.ch.setVisible(false);
    stage.add(this.ch);
    // (03-12-2026, usuario) entrada en ZONA del partido: sin la sombra del suelo (flota sobre la cancha)
    if (intro) this.ch.shadow.setVisible(false);
    const pose = ULTI_POSE[skin];
    this.ultiPose = !!pose && this.ch.showUltiFrame(intro ? 0 : pose.frame);
    if (color !== 'classic') applyCharColor(this.ch, color, skin);
    // (16-11-2026) en REPOSO, no en guardia: setReady pone la pose de carga del golpe (agachado) y el rayo, medido en el reposo
    // (ZONE_EYES), quedaba en el pelo
    this.aura = new HyperAura(st, this.ch, look.aura, look.auraPal);
    // (29-11-2026, usuario) entrada en ZONA del partido: además, un aura BLANCA que irradia (como la de la Zona de Sombra)
    if (intro) this.whiteAura = new HyperAura(st, this.ch, 'shadow', { col: 0xffffff, hot: 0xffffff, core: 0xffffff });
    this.fx = new ZoneFx(st);
    this.fx.setLook(look);
    this.fx.eyeDot = 2.5; // (usuario 16-11-2026) punto del ojo más chico en la demo
    this.flash = scene.add.rectangle(outer.x + outer.w / 2, outer.y + outer.h / 2, outer.w, outer.h, look.flash, 0).setBlendMode(Phaser.BlendModes.ADD);
    stage.add(this.flash);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick);
  }

  /**
   * (16-11-2026) cambia de ESTILO al elegir otro en el diálogo de Personalizar (la demo se crea una vez y luego solo recibe el id): antes
   * no hacía nada y se seguía viendo el primero (sin el aura ni el color del elegido)
   */
  setPower(id: string | undefined) {
    if (this.destroyed || !id || !isZoneSkin(id) || id === this.look.id) return;
    const was = this.on;
    this.zone(false);
    this.look = ZONE_SKINS[id];
    this.aura.destroy();
    this.aura = new HyperAura(this.st, this.ch, this.look.aura, this.look.auraPal);
    this.fx.setLook(this.look);
    this.flash.setFillStyle(this.look.flash, 1).setAlpha(0);
    if (was) this.zone(true);
  }

  setActive(on: boolean) {
    if (this.destroyed) return;
    this.active = on;
    if (!on) this.zone(false);
    else this.t = 0.6; // entra en Zona enseguida
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick);
    this.aura.destroy();
    this.whiteAura?.destroy();
    this.fx.destroy();
    const all: Phaser.GameObjects.GameObject[] = [];
    const walk = (o: Phaser.GameObjects.GameObject) => {
      all.push(o);
      (o as Phaser.GameObjects.Container).list?.forEach(walk);
    };
    walk(this.stage);
    this.scene.tweens.killTweensOf(all);
    if (this.stage.scene) this.stage.destroy(true);
  }

  /** Enciende / apaga la Zona (con el destello del estilo al encender). */
  private zone(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    if (on) {
      if (!this.look.noAura) this.aura.start(this.look.aura);
      this.whiteAura?.start('shadow');
      this.fx.start();
      this.flash.setAlpha(this.intro ? 0 : 0.45);
      this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: 520 });
      this.scene.tweens.add({ targets: this.ch, scaleX: this.ch.scaleX * 1.05, scaleY: this.ch.scaleY * 1.05, duration: 120, yoyo: true });
    } else {
      this.aura.stop();
      this.whiteAura?.stop();
      this.fx.stop();
    }
  }

  /**
   * (16-11-2026, usuario) el reposo sube y baja (frames del idle y rebote del torso) y el rayo no atinaba al ojo: se congela en el frame 1
   * del reposo, donde se midieron los ojos (ZONE_EYES), y sin rebote del torso. El aura y el rayo siguen animados.
   */
  private freezePose() {
    const t = this.ch.torso;
    if (t.y !== 0 || t.scaleY !== 1) {
      this.scene.tweens.killTweensOf(t);
      t.y = 0;
      t.scaleY = 1;
    }
    // con el fotograma fijo de la ULTI no se toca la animación: pausar en el frame 0 de la animación anterior (el reposo) lo cambiaba de vuelta
    if (this.ultiPose) return;
    const walk = (o: Phaser.GameObjects.GameObject) => {
      if (o instanceof Phaser.GameObjects.Sprite) {
        const a = o.anims.currentAnim;
        if (a && !o.anims.isPaused) o.anims.pause(a.frames[0]);
      }
      (o as Phaser.GameObjects.Container).list?.forEach(walk);
    };
    walk(t);
  }

  private frame(dt: number) {
    if (!this.active || this.destroyed || !this.stage.scene) return;
    // (usuario 16-11-2026) la Zona queda SIEMPRE encendida (antes: 4 s sí, 1,2 s no y el rayo desaparecía)
    this.t += dt;
    this.zone(true);
    // (16-11-2026, usuario) QUIETO y de frente: con el vaivén el rayo no atinaba al ojo. El rayo sale SOLO del ojo del lado IZQUIERDO de la
    // pantalla y la estela se va hacia afuera (izquierda), sin cruzar la cara: dx negativo y lado +1 (ZoneFx: ojo = pies + lado·dx; estela hacia −lado)
    this.ch.facing = 1;
    this.freezePose();
    this.aura.update(dt);
    this.whiteAura?.update(dt);
    const k = this.ch.scaleY;
    const head = { x: this.ch.x, y: this.ch.y - 150 * k };
    const e = zoneEyes(this.skin, 'front');
    const o = DEMO_EYE_ADJUST[this.skin] ?? DEMO_EYE_ADJUST.nxo;
    // (21-11-2026, usuario: "los rayos no salen de los ojos") el ojo de la pose congelada de la demo, medido sobre captura ampliada: ZONE_EYES (del partido)
    // + el ajuste propio de la demo por personaje. Antes: up − 4 y dx + 3 para todos, que ya no cuadraban tras remedir los ojos (quedaba en la sien / la mejilla)
    const pose = ULTI_POSE[this.skin];
    const eye = this.ultiPose ? pose.eye : (pose?.idleEye ?? { up: e.up + o.up, dx: -e.dx + o.dx });
    this.fx.update(dt, head, { x: this.ch.x, y: this.ch.y }, k, this.ch.depth, 1, false, eye);
  }

  /** (29-11-2026, usuario) fotograma de la ULTI de frente en la entrada en ZONA (los anteriores a la pose de la demo) */
  showFrame(f: number) {
    if (this.ultiPose) this.ch.showUltiFrame(f);
  }
  get finalFrame() {
    return this.ultiPose ? ULTI_POSE[this.skin].frame : -1;
  }
}

/**
 * Entrada en ZONA del tutorial: el personaje entra por un borde, activa la pose de su ULTI con el rayo y el aura,
 * y vuelve a salir por el mismo borde. `cx`, `cy` y `h` se miden en pantalla.
 */
export function playZoneEntrance(scene: Phaser.Scene, skin: string, look: ZoneSkinDef, o: { cx: number; cy: number; h: number; depth: number; onMs?: number; from?: 'left' | 'right'; color?: string }) {
  const root = scene.add.container(0, 0).setScrollFactor(0).setDepth(o.depth);
  const inner = { x: o.cx - o.h / 2, y: o.cy - o.h / 2, w: o.h, h: o.h };
  const demo = new ZoneDemo(scene, root, inner, inner, skin, look, true, o.color);
  const offscreenX = o.from === 'left' ? -inner.x - inner.w - 30 : scene.scale.width - inner.x + 30;
  root.x = offscreenX;
  const STEP_MS = 100; // (29-11-2026, usuario) más rápido (antes 140)
  scene.tweens.add({
    targets: root,
    x: 0,
    duration: 260, // (29-11-2026, usuario) entra más rápido (antes 420)
    ease: 'Cubic.easeOut',
    onComplete: () => {
      const last = demo.finalFrame;
      for (let f = 1; f <= last; f++) scene.time.delayedCall(f * STEP_MS, () => demo.showFrame(f));
      const onAt = Math.max(0, last) * STEP_MS + 80;
      scene.time.delayedCall(onAt, () => {
        demo.setActive(true); // ZONA: rayo del ojo y aura
        sfx(scene, 'zona'); // se sincroniza con el rayo y el aura de la entrada del tutorial
      });
      scene.time.delayedCall(onAt + (o.onMs ?? 1800), () => {
        if (!root.active) return;
        scene.tweens.add({ targets: root, x: offscreenX, duration: 240, ease: 'Cubic.easeIn', onComplete: () => {
          demo.destroy();
          root.destroy();
        } });
      });
    },
  });
  return root;
}

export function createZoneDemo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, skin: string, look: ZoneSkinDef): PowerDemo {
  return new ZoneDemo(scene, parent, outer, inner, skin, look);
}
