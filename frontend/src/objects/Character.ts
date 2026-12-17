import Phaser from 'phaser';
import { C } from '../ui/theme';
import { CHAR_UNITS_H, getSkin, skinMode, type SkinId } from '../characters/skins';
import { NxoActor, nxoSpritesReady, SKY_LAUNCH_ART } from './NxoActor';
import { rivalFor, sheetFor } from '../characters/catalog';
import { helicopterArt } from '../characters/helicopter';
import { matchBodyScale } from '../characters/sheets';
import { HALF_BODY, type PoseActor } from '../fx/actorPose';
import { project, VIEW } from '../view/projection';

export interface CharacterLook {
  shirt: number;
  shirtDark: number;
  shorts: number;
  hair: number;
  band: number;
  /** 'cap' = gorra; 'spiky' = pelo de picos con cinta */
  style: 'cap' | 'spiky';
  skin: number;
  skinDark: number;
  shoe: number;
  /** personaje con imágenes (si están disponibles); si no, se dibuja el vectorial */
  id?: SkinId;
}

export const PLAYER_LOOK: CharacterLook = {
  id: 'nxo',
  shirt: C.blue,
  shirtDark: C.blueDark,
  shorts: 0x2a3fa8,
  hair: 0x5a3416,
  band: C.yellow,
  style: 'cap',
  skin: 0xffc58a,
  skinDark: 0xe39a5e,
  shoe: 0xffffff,
};

/** Look del jugador con la skin elegida en el perfil (o una skin dada). */
export function playerLook(skinId?: string): CharacterLook {
  if (skinId === 'mat') return MAT_LOOK;
  return { ...PLAYER_LOOK, id: (skinId as CharacterLook['id']) ?? PLAYER_LOOK.id };
}
/** Rival automático: el personaje del catálogo distinto al del jugador (se elige por id). */
export function rivalLook(playerSkin?: string): CharacterLook {
  return { ...BOT_LOOK, id: rivalFor(playerSkin) as CharacterLook['id'] };
}
/**
 * Look de CUALQUIER skin del catálogo en la vista pedida (p. ej. el personaje real del rival en LAN:
 * `lookForSkin(opponent.skin, 'front')`).
 *  - 'back': el look del jugador con esa skin (playerLook).
 *  - 'front': el look de rival con esa skin.
 * Si la skin es desconocida (llega por red: no es de fiar), se usa el respaldo de
 * siempre: rivalLook(fallbackPlayerSkin) = el personaje del catálogo distinto al del jugador.
 */
export function lookForSkin(skinId: string | undefined, view: CharacterView = 'front', fallbackPlayerSkin?: string): CharacterLook {
  if (view === 'back') return playerLook(skinId);
  if (skinId === 'mat') return MAT_LOOK;
  if (sheetFor(skinId, 'front')) return { ...BOT_LOOK, id: skinId as CharacterLook['id'] };
  return rivalLook(fallbackPlayerSkin);
}
const BOT_LOOK: CharacterLook = {
  id: 'rival',
  shirt: C.red,
  shirtDark: C.redDark,
  shorts: 0x2b2b3d,
  hair: C.purple,
  band: 0xffffff,
  style: 'spiky',
  skin: 0xf2b27c,
  skinDark: 0xd1834d,
  shoe: C.yellow,
};

/** Paleta de Mat para el respaldo vectorial si no se cargan sus sprites. */
const MAT_LOOK: CharacterLook = {
  ...BOT_LOOK, id: 'mat', shirt: 0x147037, shirtDark: 0x084825, shorts: 0xf5f5f5,
  hair: 0x392319, band: 0x83d323, shoe: 0x235d35,
};

/** 'back' = visto de espaldas (jugador, cámara detrás); 'front' = de frente (rival / menús). */
export type CharacterView = 'front' | 'back';

const O = C.outline;
const PI = Math.PI;
// Tamaños/offsets de las texturas horneadas (origen = pies / hombro)
const BODY_OX = 48, BODY_OY = 152, BODY_W = 96, BODY_H = 156;
const RK_OX = 12, RK_OY = 32, RK_W = 112, RK_H = 64;

/** Mezcla un color con blanco (t>0) o negro (t<0). */
function shade(color: number, t: number) {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const m = t >= 0 ? 255 : 0;
  const k = Math.abs(t);
  return Phaser.Display.Color.GetColor(c.red + (m - c.red) * k, c.green + (m - c.green) * k, c.blue + (m - c.blue) * k);
}

/**
 * Personaje estilo "brawler": cabeza grande, contorno grueso, colores saturados,
 * brillos y sombreado plano. Se dibuja UNA vez en texturas (rápido en runtime).
 * El origen (0,0) está en los pies.
 *   shadow            sombra en el suelo
 *   rig               se voltea (scaleX) para poner la raqueta a izquierda/derecha
 *     torso           cuerpo (rebota en idle/carrera)
 *       racketArm     brazo + raqueta, pivota en el hombro (rebota con el cuerpo)
 */
export class Character extends Phaser.GameObjects.Container {
  readonly shadow: Phaser.GameObjects.Ellipse;
  readonly rig: Phaser.GameObjects.Container;
  readonly torso: Phaser.GameObjects.Container;
  readonly racketArm: Phaser.GameObjects.Container;
  private bobTween?: Phaser.Tweens.Tween;
  private swinging = false;
  private charging = false;
  private moving = false;
  /** sprint del DASH en curso (ignora setMoving) */
  private sprinting = false;
  private _facing = 1;
  /** true cuando el brazo es una imagen (skin); los ángulos de pose cambian respecto al vectorial. */
  private usesSkin = false;
  /** Ángulo de reposo del brazo. Imagen: cae al costado (95°). Vectorial: hacia arriba (-60°). */
  readonly restAngle: number;
  readonly skinId?: SkinId;
  /** Animaciones por sprites (solo NXO de espaldas en el partido); undefined = dibujo de siempre. */
  private nxo?: NxoActor;
  private helicopter?: Phaser.GameObjects.Image;
  private readonly helicopterSheet?: ReturnType<typeof helicopterArt>;
  private skyLaunchSprite?: Phaser.GameObjects.Image;
  private readonly view: CharacterView;
  private readonly bodyScale: number;

  zoneEye(side: number) {
    return this.nxo?.zoneEye(side);
  }

  get hasUprightHelicopterSheet(): boolean {
    const art = this.helicopterSheet;
    return !!(this.nxo && art?.anchors && this.scene.textures.exists(art.key));
  }

  setHelicopterFrame(frame?: number): boolean {
    if (frame === undefined) {
      if (this.helicopter?.visible) {
        this.helicopter.setVisible(false);
        this.torso.setVisible(true);
      }
      return false;
    }
    const art = this.helicopterSheet;
    if (!this.nxo || !art || !this.scene.textures.exists(art.key)) return false;
    if (!this.helicopter) {
      this.helicopter = this.scene.add.image(0, 0, art.key, frame).setOrigin(0.5, art.originY).setScale(art.scale * this.bodyScale);
      this.rig.add(this.helicopter);
    }
    this.torso.setVisible(false);
    this.helicopter.setFrame(frame).setPosition(0, 0).setVisible(true);
    return true;
  }

  /** Alinea el cordaje del golpe invertido con la pelota sin desplazar la sombra ni al actor de cancha. */
  alignHelicopterContact(actor: PoseActor, ball: { x: number; y: number; z: number }, weight: number) {
    const contact = this.helicopterSheet?.anchors?.contact;
    if (!this.helicopter?.visible || !contact || weight <= 0) return;
    const feet = project(actor.x, actor.y, actor.lift ?? 0);
    const target = project(ball.x, ball.y, ball.z);
    const k = feet.s * VIEW.CHAR_K;
    const contactX = (contact[0] - this.helicopter.displayOriginX) * this.helicopter.scaleX;
    const contactY = (contact[1] - this.helicopter.displayOriginY) * this.helicopter.scaleY;
    const dx = ((target.sx - feet.sx) / k + contactX) * weight;
    const dy = ((target.sy - feet.sy) / k + 2 * HALF_BODY + contactY) * weight;
    const angle = actor.spin ?? 0;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    this.helicopter.setPosition(dx * cos + dy * sin, dy * cos - dx * sin);
  }

  constructor(scene: Phaser.Scene, x: number, y: number, look: CharacterLook, view: CharacterView = 'front', { inMatch = false } = {}) {
    super(scene, x, y);
    this.skinId = look.id;
    this.view = view;

    // NXO de espaldas (partido): spritesheet animado, si cargó y las skins no están desactivadas
    const spriteId = sheetFor(look.id, view);
    this.bodyScale = inMatch && spriteId ? matchBodyScale(spriteId) : 1;
    if (spriteId) this.helicopterSheet = helicopterArt(spriteId);
    const useSprites = !!spriteId && skinMode() !== 'off' && nxoSpritesReady(scene, spriteId);
    // imágenes si el set está completo; si no, el personaje vectorial de siempre
    const skin = useSprites ? null : getSkin(scene, look.id, view);
    this.usesSkin = !!skin;
    // con imagen, el brazo ya viene en reposo (ángulo 0) y pivota en el hombro (extremo de la manga)
    this.restAngle = skin ? 0 : -60;

    this.shadow = scene.add.ellipse(0, 0, 78, 26, 0x000000, 0.3);
    this.add(this.shadow);

    this.rig = scene.add.container(0, 0);
    this.add(this.rig);

    this.torso = scene.add.container(0, 0);
    this.rig.add(this.torso);
    if (useSprites) {
      this.nxo = new NxoActor(scene, this.torso, spriteId!, inMatch);
    } else if (skin) {
      const b = skin.body;
      const img = scene.add.image(0, 0, b.key).setScale(b.scale);
      this.torso.add(img.setOrigin(b.ox / img.width, b.oy / img.height));
    } else {
      const bkey = `ch2-body-${view}-${look.style}-${look.shirt}-${look.shorts}-${look.hair}-${look.band}-${look.skin}-${look.shoe}`;
      if (!scene.textures.exists(bkey)) this.bakeBody(scene, bkey, look, view);
      this.torso.add(scene.add.image(0, 0, bkey).setOrigin(BODY_OX / BODY_W, BODY_OY / BODY_H));
    }

    // brazo con raqueta (pivota en el hombro derecho)
    this.racketArm = scene.add.container(skin ? skin.shoulder.x : 22, skin ? skin.shoulder.y : -64);
    if (useSprites) {
      // el sprite ya trae el brazo y la raqueta: el contenedor queda vacío por compatibilidad
    } else if (skin) {
      const a = skin.arm;
      const img = scene.add.image(0, 0, a.key).setScale(a.scale).setAngle(-a.angle);
      this.racketArm.add(img.setOrigin(a.ox / img.width, a.oy / img.height));
    } else {
      const rkey = `ch2-racket-${look.band}-${look.shirt}-${look.skin}`;
      if (!scene.textures.exists(rkey)) this.bakeRacket(scene, rkey, look);
      this.racketArm.add(scene.add.image(0, 0, rkey).setOrigin(RK_OX / RK_W, RK_OY / RK_H));
    }
    this.racketArm.angle = this.restAngle;
    // dentro del torso: sube/baja con el rebote del cuerpo y no se despega del hombro
    this.torso.add(this.racketArm);

    scene.add.existing(this);
    if (!this.nxo) this.startBob(1100, 3);
  }

  // ------------------------------------------------------------ dibujo
  private bakeRacket(scene: Phaser.Scene, key: string, look: CharacterLook) {
    const r = scene.make.graphics({}, false);
    r.translateCanvas(RK_OX, RK_OY);
    const frame = look.band === 0xffffff ? C.red : look.band;
    // brazo (manga + piel + muñequera)
    r.fillStyle(look.skin).fillRoundedRect(-4, -7, 28, 14, 7);
    r.lineStyle(4, O).strokeRoundedRect(-4, -7, 28, 14, 7);
    r.fillStyle(look.shirt).fillRoundedRect(-9, -10, 14, 20, 7);
    r.lineStyle(4, O).strokeRoundedRect(-9, -10, 14, 20, 7);
    r.fillStyle(0xffffff).fillRoundedRect(14, -8, 8, 16, 3);
    r.lineStyle(3, O).strokeRoundedRect(14, -8, 8, 16, 3);
    // mango
    r.fillStyle(0x3b3358).fillRoundedRect(22, -5, 26, 10, 4);
    r.lineStyle(4, O).strokeRoundedRect(22, -5, 26, 10, 4);
    r.fillStyle(0xffffff, 0.25).fillRect(26, -3, 18, 2);
    // puño sobre el mango
    r.fillStyle(look.skin).fillCircle(26, 0, 8);
    r.lineStyle(4, O).strokeCircle(26, 0, 8);
    r.fillStyle(0xffffff, 0.4).fillCircle(23, -3, 2.5);
    // cabeza de la raqueta
    r.fillStyle(0xf4f7ff).fillEllipse(68, 0, 40, 32);
    r.lineStyle(1.5, 0x9aa0c0, 1);
    for (let i = -10; i <= 10; i += 5) r.lineBetween(68 + i, -13, 68 + i, 13);
    for (let j = -9; j <= 9; j += 4.5) r.lineBetween(52, j, 84, j);
    r.lineStyle(10, O).strokeEllipse(68, 0, 46, 38);
    r.lineStyle(5, frame).strokeEllipse(68, 0, 46, 38);
    r.lineStyle(2, 0xffffff, 0.6).beginPath().arc(68, 0, 21, PI * 1.05, PI * 1.45).strokePath();
    r.generateTexture(key, RK_W, RK_H);
    r.destroy();
  }

  private bakeBody(scene: Phaser.Scene, key: string, look: CharacterLook, view: CharacterView) {
    const g = scene.make.graphics({}, false);
    g.translateCanvas(BODY_OX, BODY_OY);
    const back = view === 'back';
    const { skin, skinDark } = look;

    /** rectángulo redondeado con relleno + contorno grueso */
    const rr = (x: number, y: number, w: number, h: number, r: number, fill: number, lw = 4) => {
      g.fillStyle(fill).fillRoundedRect(x, y, w, h, r);
      g.lineStyle(lw, O).strokeRoundedRect(x, y, w, h, r);
    };
    const circ = (x: number, y: number, r: number, fill: number, lw = 4) => {
      g.fillStyle(fill).fillCircle(x, y, r);
      g.lineStyle(lw, O).strokeCircle(x, y, r);
    };

    // --- piernas
    rr(-18, -32, 14, 24, 6, skin);
    rr(4, -32, 14, 24, 6, skin);
    g.fillStyle(skinDark, 0.5).fillRect(-8, -30, 3, 20).fillRect(14, -30, 3, 20);
    // calcetines
    rr(-19, -18, 16, 10, 4, 0xffffff, 3);
    rr(3, -18, 16, 10, 4, 0xffffff, 3);
    // zapatillas grandes
    for (const sx of [-1, 1]) {
      const cx = sx * 12;
      g.fillStyle(look.shoe).fillEllipse(cx, -6, 28, 17);
      g.fillStyle(shade(look.shoe, -0.25)).fillEllipse(cx, -1, 28, 8);
      g.lineStyle(4, O).strokeEllipse(cx, -6, 28, 17);
      g.fillStyle(0xffffff, 0.55).fillEllipse(cx - 4, -10, 10, 4);
      g.fillStyle(look.shirt).fillRect(cx - 3, -7, 6, 3);
    }

    // --- shorts
    rr(-24, -50, 48, 24, 9, look.shorts);
    g.fillStyle(look.shirt).fillRect(-24 + 3, -46, 5, 16); // franja lateral
    g.fillStyle(shade(look.shorts, 0.25), 0.7).fillRoundedRect(-16, -47, 20, 5, 3);
    g.lineStyle(4, O).strokeRoundedRect(-24, -50, 48, 24, 9);

    // --- brazo izquierdo (el derecho lleva la raqueta)
    rr(-38, -74, 15, 30, 7, skin);
    rr(-39, -82, 18, 18, 8, look.shirt);
    rr(-38, -52, 16, 7, 3, 0xffffff, 3);
    circ(-30, -42, 8, skin);
    g.fillStyle(0xffffff, 0.4).fillCircle(-33, -45, 2.5);

    // --- torso
    g.fillStyle(look.shirtDark).fillRoundedRect(-28, -86, 56, 46, 17);
    g.fillStyle(look.shirt).fillRoundedRect(-28, -86, 56, 35, 17);
    g.fillStyle(shade(look.shirt, 0.45), 0.7).fillRoundedRect(-21, -82, 24, 8, 4); // brillo
    g.lineStyle(4, O).strokeRoundedRect(-28, -86, 56, 46, 17);
    // cuello
    g.fillStyle(0xffffff).fillRoundedRect(-11, -88, 22, 8, 4);
    g.lineStyle(3, O).strokeRoundedRect(-11, -88, 22, 8, 4);
    // emblema / dorsal
    circ(0, -61, 11, 0xffffff, 4);
    circ(0, -61, 6, look.band === 0xffffff ? look.shirtDark : look.band, 3);
    if (back) g.fillStyle(look.shirtDark).fillRect(-1.5, -68, 3, 14);

    // --- cabeza (grande, estilo brawler)
    const HX = 0;
    const HY = -106;
    const HR = 33;
    // orejas
    circ(-HR + 1, HY + 3, 7, skin, 3);
    circ(HR - 1, HY + 3, 7, skin, 3);
    // cara
    circ(HX, HY, HR, skin, 4);
    g.fillStyle(skinDark, 0.4).fillEllipse(0, HY + 25, 44, 14);
    g.fillStyle(skin).fillEllipse(0, HY - 1, 58, 52);

    if (!back) {
      // ojos grandes con brillo
      for (const sx of [-1, 1]) {
        const ex = sx * 11;
        g.fillStyle(0xffffff).fillEllipse(ex, HY + 6, 14, 17);
        g.lineStyle(3, O).strokeEllipse(ex, HY + 6, 14, 17);
        g.fillStyle(O).fillEllipse(ex - sx, HY + 8, 9, 11);
        g.fillStyle(0xffffff).fillCircle(ex - 2, HY + 4, 2.4).fillCircle(ex + 1, HY + 11, 1.2);
      }
      // mejillas
      g.fillStyle(0xff7a8a, 0.55).fillEllipse(-22, HY + 18, 10, 6).fillEllipse(22, HY + 18, 10, 6);
      // boca abierta sonriente
      g.fillStyle(0x6a0f2a).beginPath().arc(0, HY + 19, 8, 0, PI, false).closePath().fillPath();
      g.fillStyle(0xffffff).fillRect(-5, HY + 19, 10, 3);
      g.fillStyle(0xff6f8a).fillEllipse(0, HY + 25, 8, 4);
      g.lineStyle(3, O).beginPath().arc(0, HY + 19, 8, 0, PI, false).closePath().strokePath();
    } else {
      // nuca
      g.fillStyle(skinDark, 0.45).fillEllipse(0, HY + 24, 30, 10);
    }

    // --- pelo / gorra
    if (look.style === 'cap') {
      // domo
      const capCol = look.band;
      g.fillStyle(capCol).beginPath().arc(HX, HY - 2, HR + 1, back ? PI * 0.88 : PI, back ? PI * 2.12 : PI * 2, false).closePath().fillPath();
      g.fillStyle(shade(capCol, -0.18)).beginPath().arc(HX, HY - 2, HR + 1, back ? PI * 0.88 : PI, back ? PI * 2.12 : PI * 2, false).closePath().fillPath();
      g.fillStyle(capCol).beginPath().arc(HX, HY - 6, HR - 2, PI * 1.02, PI * 1.98, false).closePath().fillPath();
      g.lineStyle(4, O).beginPath().arc(HX, HY - 2, HR + 1, back ? PI * 0.88 : PI, back ? PI * 2.12 : PI * 2, false).closePath().strokePath();
      g.fillStyle(0xffffff, 0.45).fillEllipse(-11, HY - 24, 16, 7);
      circ(0, HY - 34, 3.5, shade(capCol, -0.2), 3); // botón
      if (!back) {
        // visera hacia la cámara
        g.fillStyle(shade(capCol, -0.28)).fillEllipse(0, HY - 8, 58, 12);
        g.lineStyle(4, O).strokeEllipse(0, HY - 8, 58, 12);
        g.fillStyle(0xffffff, 0.3).fillEllipse(-10, HY - 10, 20, 3);
      } else {
        // cierre trasero + mechón de pelo
        rr(-12, HY + 2, 24, 7, 3, shade(capCol, -0.3), 3);
        g.fillStyle(look.hair).fillEllipse(0, HY + 14, 36, 12);
        g.lineStyle(3, O).strokeEllipse(0, HY + 14, 36, 12);
      }
    } else {
      // pelo de picos + cinta
      const hc = look.hair;
      const spikes: [number, number, number, number, number, number][] = [
        [-30, HY - 12, -26, HY - 42, -12, HY - 24],
        [-16, HY - 26, -6, HY - 50, 4, HY - 28],
        [0, HY - 28, 14, HY - 50, 20, HY - 24],
        [14, HY - 24, 30, HY - 40, 31, HY - 10],
      ];
      for (const s of spikes) {
        g.fillStyle(hc).fillTriangle(s[0], s[1], s[2], s[3], s[4], s[5]);
        g.lineStyle(4, O).strokeTriangle(s[0], s[1], s[2], s[3], s[4], s[5]);
      }
      const a0 = back ? PI * 0.9 : PI;
      const a1 = back ? PI * 2.1 : PI * 2;
      g.fillStyle(hc).beginPath().arc(HX, HY - 2, HR + 1, a0, a1, false).closePath().fillPath();
      g.lineStyle(4, O).beginPath().arc(HX, HY - 2, HR + 1, a0, a1, false).closePath().strokePath();
      g.fillStyle(0xffffff, 0.4).fillEllipse(-10, HY - 20, 16, 7);
      if (!back) {
        // flequillo en picos sobre la frente
        for (const fx of [-18, -4, 10]) {
          g.fillStyle(hc).fillTriangle(fx, HY - 9, fx + 8, HY - 9, fx + 4, HY - 3);
        }
      }
      // cinta
      rr(-HR - 1, HY - 17, (HR + 1) * 2, 9, 3, look.band, 4);
      g.fillStyle(look.shirt).fillRect(-HR + 8, HY - 15, 6, 5).fillRect(HR - 14, HY - 15, 6, 5);
      if (!back) {
        // cejas enfadadas pero simpáticas
        g.lineStyle(5, O).lineBetween(-20, HY - 6, -4, HY - 1).lineBetween(20, HY - 6, 4, HY - 1);
      }
    }

    g.generateTexture(key, BODY_W, BODY_H);
    g.destroy();
  }

  /** Lado de la raqueta en pantalla: 1 = derecha, -1 = izquierda. */
  get facing() {
    return this._facing;
  }
  set facing(f: number) {
    this._facing = f >= 0 ? 1 : -1;
    // con sprites NO se voltea: el lado decide si el golpe es de derecha (+1) o de revés (-1)
    if (this.nxo) this.nxo.setFacing(this._facing);
    else this.rig.scaleX = this._facing;
  }

  private startBob(duration: number, amp: number) {
    this.bobTween?.stop();
    this.torso.y = 0;
    this.bobTween = this.scene.tweens.add({
      targets: this.torso,
      y: -amp,
      scaleY: 1 + amp * 0.006,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /**
   * Cambia la animación entre idle y carrera. `dirX` = dirección lateral en pantalla
   * (>0 derecha, <0 izquierda); con sprites voltea la carrera hacia el lado al que se corre.
   */
  setMoving(m: boolean, dirX = 0, speedK?: number) {
    if (this.sprinting) return; // durante el sprint del DASH la animación la decide setSprint
    if (this.nxo) {
      // speedK (0..1, velocidad real con inercia): sin él, comportamiento de siempre (p. ej. el rival)
      this.nxo.setMoving(m, dirX, speedK);
      return;
    }
    if (m === this.moving) return;
    this.moving = m;
    if (m) this.startBob(130, 6);
    else this.startBob(1100, 3);
  }

  /**
   * Sprint del DASH (src/logic/DashSprint.ts): carrera muy rápida hacia `dirX`; al terminar, `land` = frenada.
   * Sin sprites: rebote de carrera rápido.
   */
  setSprint(on: boolean, dirX = 0, land = false) {
    this.sprinting = on;
    if (this.nxo) {
      this.nxo.setSprint(on, dirX, land);
      return;
    }
    this.moving = on;
    if (on) this.startBob(90, 7);
    else this.startBob(1100, 3);
  }

  /** Sprint del DASH (o su frenada) en curso. */
  get dashing(): boolean {
    return this.sprinting || !!this.nxo?.dashing;
  }

  /** Se soltó el joystick corriendo rápido (inercia): la parada lleva frenada. Solo con sprites. */
  skid() {
    this.nxo?.skid();
  }

  /** Cambio de sentido lateral corriendo (inercia): frenada y giro. Solo con sprites de NXO. */
  brakeTurn(newDir: number) {
    this.nxo?.brakeTurn(newDir);
  }

  /** DEFENSIVO SAMURAI: revés fuerte (golpes-4) quieto en su cuadro 4 mientras crece el aro (ver NxoActor.pinSamuraiFrame) */
  pinSamuraiFrame() {
    this.nxo?.pinSamuraiFrame();
  }

  /** pose de CARGA quieta (COMBO de AGILIDAD del rival): ver NxoActor.setChargeStill; sin hoja, la carga de siempre */
  setChargeStill(on: boolean) {
    if (this.nxo) this.nxo.setChargeStill(on);
    else this.setCharging(on);
  }

  /** Pose de tiro cargado: raqueta muy atrás, temblando, hasta golpear o cancelar. */
  setCharging(on: boolean) {
    if (this.nxo) {
      this.nxo.setCharging(on);
      return;
    }
    if (on === this.charging) return;
    this.charging = on;
    if (this.swinging) return;
    this.scene.tweens.killTweensOf(this.racketArm);
    // carga: brazo echado atrás (arriba) listo para pegar
    const back = this.usesSkin ? -55 : -115;
    if (on) {
      this.scene.tweens.add({
        targets: this.racketArm,
        angle: back,
        duration: 160,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (!this.charging) return;
          this.scene.tweens.add({ targets: this.racketArm, angle: back + 6, duration: 55, yoyo: true, repeat: -1 });
        },
      });
    } else {
      this.scene.tweens.add({ targets: this.racketArm, angle: this.restAngle, duration: 200, ease: 'Quad.easeOut' });
    }
  }

  // ------------------------------------------------------------ solo con sprites (no-op en el resto)
  /** Guardia: la pelota viene hacia el jugador y está cerca. */
  setReady(on: boolean) {
    this.nxo?.setReady(on);
  }
  /** (09-12-2026) cargando con la pose de la derecha (golpes-3): el aro de la carga va un poco a la izquierda */
  chargingForehand(): boolean {
    return this.nxo?.chargingForehand() ?? false;
  }

  holdComboCharge(kind: 'precision' | 'strength' | 'spin'): boolean {
    return this.nxo?.holdComboCharge(kind) ?? false;
  }

  /** (17-12-2026) el rival devolvió: suelta la pose del golpe del COMBO para poder responder (NxoActor.cancelComboPose) */
  cancelComboPose() {
    this.nxo?.cancelComboPose();
  }

  releaseComboCharge() {
    this.nxo?.releaseComboCharge();
  }

  get comboAdvance(): number {
    return this.nxo?.comboAdvance ?? 0;
  }

  /** INFERNO DRIVE: pose de espera de su hoja propia (congelada). false = no hay hoja: se usa la guardia de siempre. */
  infernoHold(): boolean {
    return this.nxo?.infernoHold() ?? false;
  }
  /** (21-11-2026) un fotograma fijo de la hoja de la ULTI (demo de ZONA); false = este personaje no la tiene */
  showUltiFrame(frame: number): boolean {
    return this.nxo?.showInfernoFrame(frame) ?? false;
  }

  /** INFERNO DRIVE: último fotograma de preparación, justo antes del golpe. */
  infernoPre() {
    this.nxo?.infernoPre();
  }

  /** INFERNO DRIVE cancelado o sin golpe: sale de la pose de espera. */
  infernoRelease() {
    this.nxo?.infernoRelease();
  }

  /** Saque: la pelota acaba de salir hacia arriba. `kind`: con efecto usa su propio golpe (hojas nuevas). */
  /** (cambio 827) `riseS`: segundos que tarda la pelota en llegar arriba (rival del tutorial: frames 1-3 repartidos en la subida) */
  /** (cambio 828) `onRelease`: se llama cuando el clip suelta la pelota (frame 2); sin sprite, en seguida */
  serve(kind: 'normal' | 'spin' = 'normal', tutorialRival = false, riseS?: number, onRelease?: () => void) {
    if (!this.nxo) {
      onRelease?.();
      return;
    }
    this.nxo.serve(kind, tutorialRival, riseS, onRelease);
  }

  /** Sacador quieto antes de lanzar: reposo = bote de la pelota (solo hojas nuevas de NXO). */
  setServeIdle(on: boolean) {
    this.nxo?.setServeIdle(on);
  }

  /** Pelota del bote sincronizada con la mano del clip ({ z, dy } en unidades del mundo), o null si no se está botando. */
  serveBounceBall(): { z: number; dy: number } | null {
    return this.nxo?.serveBounceBall() ?? null;
  }

  /** Diagnóstico: estado, clip y frame del sprite (null = sin hojas nuevas). */
  debugInfo() {
    return this.nxo?.debugInfo() ?? null;
  }

  /** (25-11-2026) Diagnóstico de precisión (fx/hitDebug.ts, solo con dev.hitDebug): aviso cuando el golpe llega a su frame de impacto. */
  set onSwingImpact(fn: (() => void) | undefined) {
    if (this.nxo) this.nxo.onSwingImpact = fn;
  }
  /** (25-11-2026) ms hasta el frame de impacto del golpe en curso (0 = ya llegó / sin sprites). */
  msToImpact() {
    return this.nxo?.msToImpact() ?? 0;
  }
  /** (25-11-2026) Diagnóstico (fx/hitDebug.ts): punto del dibujo del sprite en mundo (null = sin sprites). */
  debugPoint(dx: number, z: number) {
    return this.nxo?.debugPoint(dx, z) ?? null;
  }
  /** (03-12-2026) el golpe en curso va en espejo (rival de frente, derecha volteada para la pelota a la derecha) */
  get swingMirror() {
    return !!this.nxo?.swingMirror && !!this.nxo?.sprite.flipX;
  }

  /** Camina (en vez de correr) durante `ms`: entrada a la cancha al empezar el partido. */
  walkFor(ms: number) {
    this.nxo?.walkFor(ms);
  }

  /** Suelta la pose del REMATE sin golpear (ver NxoActor.releaseRemate). */
  releaseRemate() {
    this.nxo?.releaseRemate();
  }

  /** Estirada con su animación (hojas nuevas). false = sin hoja: el llamador inclina el cuerpo. */
  /** `hold` (17-11-2026): se queda tendido al final de la estirada (BOLA DE ENERGÍA), sin la recuperación. */
  lunge(side: number, hold = false): boolean {
    return this.nxo?.lunge(side, hold) ?? false;
  }

  /** Clip acrobático de AGILIDAD. Devuelve false cuando se debe usar la estirada estándar. */
  comboAgility(toRight: boolean, speed = 1): boolean {
    return this.nxo?.comboAgility(toRight, speed) ?? false;
  }

  /** (usuario) ms hasta el cuadro sostenido del COMBO de AGILIDAD con secuencia propia (null = sin ella) */
  comboAgilityReachMs(): number | null {
    return this.nxo?.comboAgilityReachMs() ?? null;
  }
  /** (usuario) ms desde el golpe (cuadro del contacto) hasta el final de esa secuencia (null = sin ella) */
  comboAgilityReleaseMs(): number | null {
    return this.nxo?.comboAgilityReleaseMs() ?? null;
  }
  holdComboAgility(): boolean {
    return this.nxo?.holdComboAgility() ?? false;
  }

  releaseComboAgility(): boolean {
    return this.nxo?.releaseComboAgility() ?? false;
  }

  /** (27-11-2026) la estirada llega a su cuadro de contacto en `sec` segundos */
  lungeSync(sec: number) {
    this.nxo?.lungeSync(sec);
  }

  /** Recibe un ataque especial (aturdido / impacto del INFERNO). false = sin hoja: el llamador usa el giro de siempre. */
  /** Tutorial: congela la pose actual (sin temblor ni animación). */
  freezePose() {
    this.nxo?.freezePose();
  }

  /** (16-12-2026) suelta freezePose: la animación sigue desde el cuadro en que quedó (pelota quieta del DEFENSIVO). */
  resumePose() {
    this.nxo?.resumePose();
  }

  /** REMATE del globo: pose de preparación del remate con salto congelada hasta el golpe (false = sin hoja). */
  /** (04-12-2026) SUPER SMASH: pose quieta del smash-power en el cuadro `frame` (ver NxoActor.rematePose). */
  rematePose(frame: number): boolean {
    return this.nxo?.rematePose(frame) ?? false;
  }

  /** Centro del cordaje del cuadro de impacto, relativo a los pies. */
  smashRacketContact(): { dx: number; z: number } {
    return this.nxo?.smashRacketContact() ?? { dx: 0, z: 150 };
  }

  remateHold(): boolean {
    return this.nxo?.remateHold() ?? false;
  }

  /** (18-11-2026) Duelo en la red: congela la estirada en el cuadro del contacto (ver NxoActor.holdDiveReach). */
  holdDiveReach(): boolean {
    return this.nxo?.holdDiveReach() ?? false;
  }
  /** (14-12-2026) suelta la estirada congelada en su contacto (ver NxoActor.releaseDiveReach) */
  releaseDiveReach(): boolean {
    return this.nxo?.releaseDiveReach() ?? false;
  }

  /** (18-11-2026) Salto del remate: clip del smash desde el inicio, congelado en la pose de pies atrás (ver NxoActor.remateJump). */
  remateJump(onTakeoff?: () => void, prepSpeed?: number): boolean {
    return this.nxo?.remateJump(onTakeoff, prepSpeed) ?? false;
  }

  remateStrike(fall: () => void): number | undefined {
    return this.nxo?.remateStrike(fall);
  }

  /** (20-11-2026) el golpe en curso se queda `ms` en su frame de impacto (ESPECIAL; ver NxoActor.holdImpact) */
  holdImpact(ms: number) {
    this.nxo?.holdImpact(ms);
  }

  /** (21-11-2026) ULTI HURACAN: deja el golpe en curso congelado en su frame `frame` (indice) hasta releaseFollowThrough (ver NxoActor). */
  specialCineWindup() {
    return this.nxo?.specialCineWindup();
  }

  holdFollowThrough(frame: number, ms = 0) {
    this.nxo?.holdFollowThrough(frame, ms);
  }

  releaseFollowThrough() {
    this.nxo?.releaseFollowThrough();
  }

  /** (29-11-2026) empujón de la ZONA: frenada arrastrado, sin estrellas (ver NxoActor.zoneShove) */
  zoneShove(ms: number | null): boolean {
    return this.nxo?.zoneShove(ms) ?? false;
  }

  /** (09-12-2026) DEFENSIVO contra el ESPECIAL: pose de devolver (cuadro 6 de la derecha / revés) antes del aturdido */
  impactContact(ms: number): boolean {
    return this.nxo?.impactContact(ms) ?? false;
  }

  impactStun(kind: 'smash' | 'inferno', ms: number, throwRacket = true): boolean {
    return this.nxo?.impactStun(kind, ms, throwRacket) ?? false;
  }
  /** (13-12-2026) quita la raqueta que el propio dibujo tiró al aturdirse (impactStun con throwRacket): la cambia la de la escena */
  dropThrownRacket() {
    this.nxo?.dropThrownRacket();
  }

  /** (usuario) fin del bloqueo de RESISTENCIA (tras devolver) */
  endComboBlock() {
    this.nxo?.endComboBlock();
  }
  comboBlock(ms: number): boolean {
    return this.nxo?.comboBlock(ms) ?? false;
  }

  get racketReleaseMs() {
    return this.nxo?.racketReleaseMs;
  }

  /** Sin raqueta (ULTI recibida): reposo y carrera sin raqueta si la hoja los trae (ver NxoActor.setNoRacket). */
  setNoRacket(on: boolean) {
    this.nxo?.setNoRacket(on);
  }

  /** Recoge la raqueta con su animación; `onGrab` cuando la mano la toma. Devuelve la duración en ms (0 = sin clip). */
  pickupRacket(onGrab?: () => void): number {
    if (!this.nxo) {
      onGrab?.();
      return 0;
    }
    return this.nxo.pickupRacket(onGrab);
  }

  /** El aturdido en curso ya trae las estrellas dibujadas (no poner las de la escena). */
  get stunStarsDrawn() {
    return this.nxo?.stunStarsDrawn ?? false;
  }

  /** Recogiendo la raqueta (clip en curso). */
  get pickingUp() {
    return this.nxo?.pickingUp ?? false;
  }

  /** Reacción al acabar un punto. `force` (27-11-2026): también sin raqueta (tutorial nivel 6). */
  pointEnd(won: boolean, epic = false, force = false) {
    this.nxo?.pointEnd(won, epic, force);
  }

  /** (27-11-2026) termina ya su aturdido (sale a correr) */
  endStun() {
    this.nxo?.endStun();
  }

  /** Tiene hoja de sprites (poses de final propias). */
  get hasSheet() {
    return !!this.nxo;
  }

  /** Poses finales (textura + frame) para dibujarlas en la pantalla de resultados. */
  endPoses() {
    return this.nxo?.endPoses() ?? null;
  }

  /** Clips de frente (reposo, victoria, derrota) para la pantalla de resultados. */
  endClips() {
    return this.nxo?.endClips() ?? null;
  }

  /** Partido perdido. */
  defeat() {
    this.nxo?.defeat();
  }

  /** Clip suelto de la hoja nueva (intro, saludo, espera activa, caminar, volea, dejada…). */
  emote(name: Parameters<NxoActor['emote']>[0]) {
    this.nxo?.emote(name);
  }

  /** Saque: la pelota está a punto de llegar a la altura de golpeo. */
  serveRelease() {
    this.nxo?.serveRelease();
  }

  /** (cambio 846) revés aunque se vea de frente (pose de carga y golpe); solo el tutorial nivel 1, P1 */
  setForceBackhand(on: boolean) {
    if (this.nxo) this.nxo.forceBackhand = on;
  }

  /** (14-12-2026, usuario) SAMURAI: su devolución de revés no usa el sprite nuevo (backhand-power-alt), solo el de siempre */
  setNoBackhandAlt(on: boolean) {
    if (this.nxo) this.nxo.noBackhandAlt = on;
  }

  /** (cambio 821) contacto del saque: el clip pasa al frame de impacto en el mismo instante del golpe físico */
  serveContact() {
    this.nxo?.serveContact();
  }

  /** (cambio 820) el saque espera parado (frame 3 o, ya soltado, frame 4 hasta el contacto): nadie de fuera debe reanudarlo */
  serveHeld(): boolean {
    return this.nxo?.serveHeld() ?? false;
  }

  /** Tiempo entre soltar el clip de saque y el contacto de la raqueta (para sincronizar el golpe). */
  serveContactDelay() {
    return this.nxo?.serveContactDelay() ?? 0.12;
  }

  /**
   * Centro del cordaje en el frame de impacto del saque: `z` (altura sobre los pies) y `dx` (lado en pantalla, + =
   * derecha), en unidades del personaje. Personajes vectoriales (sin hoja): los valores de siempre.
   */
  serveRacket(): { dx: number; z: number } {
    return this.nxo?.serveRacket() ?? { dx: 28 * this.facing, z: 185 };
  }

  /** ¡A LAS ESTRELLAS!: usa la hoja de vuelo si el personaje la tiene. */
  launchPose(centerY: number): boolean {
    const id = sheetFor(this.skinId, this.view);
    const art = id && SKY_LAUNCH_ART[id];
    if (this.nxo && art && this.scene.textures.exists(art.key) && this.scene.textures.get(art.key).has('2')) {
      if (!this.skyLaunchSprite) {
        this.skyLaunchSprite = this.scene.add.image(0, centerY, art.key, 0);
        this.add(this.skyLaunchSprite);
      }
      this.skyLaunchSprite.setY(centerY).setScale((CHAR_UNITS_H / art.height) * this.bodyScale).setVisible(true);
      this.setSkyLaunchAngle(0);
      this.rig.setVisible(false);
      return true;
    }
    return this.nxo?.launchPose() ?? false;
  }

  setSkyLaunchAngle(angle: number) {
    const sprite = this.skyLaunchSprite;
    if (!sprite?.visible) return;
    const step = Math.round(angle / 120);
    const frame = Phaser.Math.Wrap(step, 0, 3);
    if (sprite.frame !== sprite.texture.get(frame)) sprite.setFrame(frame);
    // La pose ya está girada en la textura. Se compensa su ángulo para que el giro del contenedor siga siendo continuo.
    sprite.setAngle(-120 * frame);
  }

  /** Reacción EXPRESS (DUELO RED): celebra / se lamenta acelerado. */
  quickReact(won: boolean) {
    this.nxo?.quickReact(won);
  }

  /** Celebración de partido ganado. */
  victory() {
    this.nxo?.victory();
  }

  /** Vuelve a la pose neutra (el jugador se recoloca para un nuevo punto). */
  resetPose() {
    this.setHelicopterFrame();
    if (this.skyLaunchSprite?.visible) {
      this.skyLaunchSprite.setVisible(false);
      this.rig.setVisible(true);
    }
    this.nxo?.resetPose();
  }

  /**
   * Animación de golpe: preparación hacia atrás y barrido por delante del cuerpo.
   * `overhead`: remate (SMASH o pelota alta). Solo lo usa el personaje con sprites.
   * Devuelve los ms hasta el impacto visual de la raqueta (para sincronizar los efectos; 0 = ya).
   */
  /**
   * (09-12-2026, usuario) golpe de DERECHA FUERTE (golpes-3, forehand-power) COMPLETO, desde su primer cuadro, aunque haya otro golpe en curso:
   * el peloteo de la BOLA DE ENERGÍA. Devuelve los ms hasta el impacto (0 = sin hoja: el golpe fuerte de siempre).
   */
  swingFull(): number {
    if (this.nxo) return this.nxo.swingFull();
    return this.swing(true);
  }

  swing(power = false, overhead = false, special = false, volley = false, chargePose = false, comboStroke = false, forehandSpecial = false, forcedAlternate?: boolean): number {
    // `special`: ataque especial SMASH (remate con salto si el personaje tiene esa animación)
    // `volley`: volea en la red (clip propio si el personaje lo tiene; si no, el golpe normal)
    // `chargePose`: arranca en la pose de carga (frame 4) aunque venga corriendo (cinemática del ESPECIAL)
    if (this.nxo) return this.nxo.swing(overhead, power, special, volley, chargePose, comboStroke, undefined, forehandSpecial, forcedAlternate);
    if (this.swinging) return 0;
    this.swinging = true;
    this.charging = false;
    this.scene.tweens.killTweensOf(this.racketArm);
    // golpe: preparación atrás (arriba) y barrido hacia adelante/abajo
    const prep = this.usesSkin ? -60 : -5;
    const hit = this.usesSkin ? (power ? 130 : 110) : power ? 190 : 150;
    this.scene.tweens.chain({
      targets: this.racketArm,
      tweens: [
        { angle: prep, duration: 60, ease: 'Quad.easeOut' },
        { angle: hit, duration: power ? 120 : 100, ease: 'Quad.easeIn' },
        ...(power ? [{ angle: hit + (this._facing >= 0 ? 7 : -7), duration: 24, ease: 'Sine.easeOut' }, { angle: hit, duration: 24, ease: 'Sine.easeInOut' }] : []),
        { angle: this.restAngle, duration: 280, ease: 'Back.easeOut' },
      ],
      onComplete: () => (this.swinging = false),
    });
    this.scene.tweens.add({ targets: this.rig, scaleY: 0.9, duration: 80, yoyo: true, ease: 'Quad.easeOut' });
    return 0; // personaje vectorial: comportamiento de siempre
  }
}




