import { installTapSound } from '../fx/uiSound';
import { playOp } from '../net/gameOps';
import { markSceneRestart, releaseSceneTexturesOnExit } from '../ui/sceneTextures';
import Phaser from 'phaser';
import { FONT, restartOnResize, textStyle } from '../ui/theme';
import { backButton, stadiumBg } from '../ui/ui';
import { Character, playerLook } from '../objects/Character';
import { getProfile, setCharColor, setCharge, setDefensive, setInferno, setSkin, setSmash } from '../logic/Profile';
import { CHAR_COLOR_LIST, type CharColorId, charColorFor, charColorInfo, charColorOwned } from '../domain/charColors';
import { applyCharColor } from '../fx/CharColorFx';
import { type UnlockKey, UNLOCK_LEVEL, isUnlocked, unlockLabel } from '../domain/unlocks';
import { GUS, skinById } from '../characters/catalog';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import { passHeroSkin, rosterPortrait } from '../characters/passPortrait';
import { addPortrait, portraitDef } from '../characters/portrait';
import { MASCOTA_IDS, MASCOTA_NAME, PET_ART, addPetIdle, addPetShadow, isMascotaId, petArt, petDefReady, placePetBeside, queueMascotaCorriendo, queueMascotaDefensivo, queueMascotaPerfil, queueMascotaQuieto } from '../mascotas/mascotaArt';
import type { MascotaId } from '../domain/player';
import type { SkinId } from '../characters/skins';
import { ABILITIES, type AbilityDef, type AbilityId } from '../logic/Abilities';
import { bakeImage } from '../ui/bakeImage';
import { drawAbilityIcon, drawDefensiveIcon, drawDisc } from '../ui/icons';
import { DEFENSIVE_POWERS, type DefensivePower, PET_DEFENSIVE, defensiveOwned, defensivePowerDef, defensivePowerOf, petOfDefensive } from '../domain/defensivePowers';
import { createDefensiveDemo, createPetDemo, createSpecialDemo, createStyleDemo, queuePowerDemoFx } from '../fx/powerDemo';
import { roundedPoly } from '../ui/shapes';
import { arcadeButton } from '../ui/modeButtons';
import { hyperTexture } from '../ui/AbilityButton';
import { commit, getPlayer } from '../domain/playerStore';
import { itemId } from '../domain/player';
import { shopOffers } from '../domain/shopRotation';
import type { ItemKind } from '../domain/player';
import { isDevMode } from '../domain/devMode';
import { GUIDE, guidedStep } from '../domain/tutorial';
import { markTutorialSeen } from '../domain/operations';
import { guideFocus } from '../ui/guideFocus';
import { equipStyle } from '../domain/operations';
import type { StyleId } from '../domain/player';
import { STYLE_LOOK, styleLook } from '../ui/styleLook';
import { createTrailPreview, drawTrailStatic } from '../fx/ballTrailFx';
import { RANKED } from '../domain/rankedConfig';
import { LEAGUE_2V2 } from '../domain/league2v2';
import { ZONE_KNOCK_MAX, ZONE_RAY_BONUS, ZONE_STAT_KEYS, ZONE_STAT_MAX, type ZoneStatKey, zoneStatMax, zoneStatsOf } from '../domain/zoneProgress';
import { INFERNO_POWERS, infernoOwned, infernoPowerDef, isLegendaryInferno, type InfernoPower } from '../domain/infernoPowers';
import { addBallPreview, ensureBallAnims, queueInfernoArt, queueInfernoBallFor } from '../fx/InfernoFx';
import { addMeteorPreview, queueApocalipsisArt } from '../fx/apocalipsisCine';
import { queueAuraSmoke } from '../fx/SmashCinematic';
import { type PowerSlot, openPowerDialog } from '../ui/PowerDialog';
import { DemoFxLoader } from '../ui/demoFxLoader';
import { type LoadingSpinner, addLoadingSpinner } from '../ui/loadingSpinner';
import { SMASH_POWERS, type SmashPower, smashOwned, smashPowerDef, smashPowerOf } from '../domain/smashPowers';
import { MASCOTA_RARITY, itemRarity, priceFor, shopItem } from '../domain/shopCatalog';
import { devUnlockPets, equipDefensive, equipMascota, unequipMascota } from '../domain/operations';
import { petOwned, petsUnlocked, syncPetsUnlock } from '../domain/pets';
/** grupos que necesitan las demostraciones EN ACCIÓN (ui/demoFxLoader.ts) */
const DEMO_GROUPS = ['sprites', 'fx'];
/** (09-12-2026, usuario) aviso de la card MASCOTAS bloqueada (corto y simple) */
const PETS_LOCKED_MSG = 'SUBE A LIGA PLATA (1v1 o 2v2)';
import { sfx } from '../fx/sfx';
import { RARITY_STYLE } from '../ui/rarity';
import { slideAlert } from '../ui/slideAlert';
import { elementTexture } from '../ui/AbilityButton';
import { CHARGE_FX, type ChargeFxId, chargeFxOf, chargeFxOwned } from '../domain/chargeFx';
import { chargeFxReady, chargePreview, queueChargeFxArt } from '../fx/chargeFx';
import { INFERNO } from '../logic/InfernoDrive';
import { ZONE } from '../logic/Zone';
import { ZONE_SKINS, ZONE_SKIN_IDS, type ZoneSkinDef, type ZoneSkinId, equipZoneSkin, zoneSkinOf, zoneSkinOwned } from '../domain/zoneSkins';
import { createZoneDemo } from '../fx/zoneDemo';
import { masteryProgress, passiveOf } from '../domain/characterPassives';
import { PASSIVE_LABEL, drawPassiveIcon, skinName } from '../ui/passiveInfo';
import { refitWhenFontsReady } from '../ui/fitText';
import { BUTTON_ART, addDefButton, queueDefButtonArt } from '../ui/buttonArt';
import { EmoteLoadoutScene } from './EmoteLoadoutScene';
import { MasteryScene } from './MasteryScene';
import { openDefensiveEvoView } from '../ui/DefensiveEvoView';
import { addNotifDot } from '../ui/notifDot';
import { defEvoHasPending } from '../domain/defensiveEvolution';

/** Arte de los botones de habilidad. `box` = círculo visible en px de la imagen (sin margen transparente). */
const ABILITY_ART: Partial<Record<AbilityId, { key: string; file: string; w: number; h: number; box: { x0: number; y0: number; x1: number; y1: number } }>> = {
  dash: { key: 'btn-dash', file: 'assets/btn-dash.webp', w: 1312, h: 1199, box: { x0: 144, y0: 99, x1: 1146, y1: 1122 } },
  smash: { key: 'btn-smash', file: 'assets/btn-smash.webp', w: 1312, h: 1199, box: { x0: 153, y0: 105, x1: 1134, y1: 1116 } },
};

const NAVY = 0x0b1733;
const NEON = 0x3a7bff;
/** (14-12-2026, usuario) las cards de la vitrina (nombre del personaje, CAMBIAR PERSONAJE y REACCIONES): todas del mismo tamaño */
const SHOWCASE_CARD = { w: 164, h: 60 } as const;

/** Separación entre tarjetas (filas y columnas) de la cuadrícula de habilidades: la misma en todas. */
const GRID_GAP = 12;
/** Columna de la cuadrícula: izquierda (0) o derecha (1). Mismos márgenes que el resto de la pantalla (30 px). */
/**
 * Hueco POR DEFECTO de cada selector de PERSONALIZAR (CARGANDO GOLPE, DEFENSIVO, ESPECIAL y ULTI; el EFECTO PELOTA ya lo tiene en 'classic'):
 * el poder base que viene con el juego se muestra con el nombre POR DEFECTO y su nombre real al inicio de la descripción. Solo cambia lo que se
 * ve: los ids no se tocan (regla de docs/BASE-DE-DATOS.md). La ZONA aún no tiene aspectos: se queda como está.
 */
function byDefault(isBase: boolean, name: string, desc: string): { name: string; desc: string } {
  return isBase ? { name: 'POR DEFECTO', desc: `${name}: ${desc}` } : { name, desc };
}
/** nombre de cada EFECTO PELOTA (estela; ui/styleLook.ts) */
const STYLE_NAME: Record<string, string> = { classic: 'POR DEFECTO', blue: 'AZUL', red: 'ROJO', pink: 'ROSADO', green: 'VERDE', gold: 'ORO', rainbow: 'ARCOÍRIS', ember: 'BRASAS', frost: 'HIELO', tulip: 'TULIPANES', hearts: 'CORAZONES', stars: 'ESTRELLAS', neon: 'NEÓN', smoke: 'HUMO' };

/**
 * Frame 'trim' de una imagen: solo su contenido (sin el margen transparente). Se mide una vez y queda en la textura;
 * si no se puede medir, el frame completo.
 */
function trimFrame(scene: Phaser.Scene, key: string): string | undefined {
  const tex = scene.textures.get(key);
  if (tex.has('trim')) return 'trim';
  try {
    const src = tex.getSourceImage() as CanvasImageSource & { width: number; height: number };
    const cv = document.createElement('canvas');
    cv.width = src.width;
    cv.height = src.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(src, 0, 0);
    const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
    for (let y = 0; y < cv.height; y++) {
      for (let x = 0; x < cv.width; x++) {
        if (px[(y * cv.width + x) * 4 + 3] > 40) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return undefined;
    tex.add('trim', 0, x0, y0, x1 + 1 - x0, y1 + 1 - y0);
    return 'trim';
  } catch {
    return undefined;
  }
}

const gridCol = (W: number, col: 0 | 1) => {
  const w = (W - 60 - GRID_GAP) / 2;
  return { x: 30 + col * (w + GRID_GAP), w };
};

/** Habilidad pasiva del personaje (se muestra sin recarga): lo que hace y su icono. */
interface PassiveDef {
  name: string;
  desc: string;
  color: number;
  colorDark: number;
  /** textura del botón del partido, si la hay (se carga en `preload`) */
  art?: string;
  /** icono dibujado (si no hay textura): centrado en (0,0) con radio R */
  draw?: (g: Phaser.GameObjects.Graphics, R: number) => void;
}

const PASSIVES: Record<'spin' | 'charge', PassiveDef> = {
  // saque con efecto: el icono es la pelota con el rastro (remolino) que deja al curvar; ya no usa el botón del saque
  spin: {
    name: 'Efecto pelota',
    desc: 'Saque con efecto: la pelota curva hacia el lado que apuntas.',
    color: 0x8a6bff,
    colorDark: 0x4a35b8,
    draw: (g, R) => {
      const bx = R * 0.22;
      const by = -R * 0.02;
      // rastro: tres arcos que giran alrededor de la pelota y se desvanecen hacia atrás
      for (let i = 0; i < 3; i++) {
        const r = R * (0.5 + i * 0.15);
        const a0 = Math.PI * (0.62 + i * 0.1);
        const a1 = Math.PI * (1.5 + i * 0.05);
        g.lineStyle(R * (0.15 - i * 0.03), 0xffffff, 0.95 - i * 0.28).beginPath().arc(bx, by, r, a0, a1).strokePath();
      }
      // pelota
      g.fillStyle(0x0a1638).fillCircle(bx, by, R * 0.4);
      g.fillStyle(0xd7f53a).fillCircle(bx, by, R * 0.33);
      g.lineStyle(R * 0.06, 0xffffff, 0.95).beginPath().arc(bx - R * 0.42, by, R * 0.34, -0.85, 0.85).strokePath();
      g.fillStyle(0xffffff, 0.7).fillCircle(bx + R * 0.1, by - R * 0.14, R * 0.07);
    },
  },
  // golpe cargado: se mantiene para cargar (arco azul que pasa a dorado); con el joystick sale cortita, globo o cruzado
  charge: {
    name: 'Cargando golpe',
    desc: 'Mantén para cargar más fuerza. Con el joystick: cortita, globo o cruzado.',
    color: 0x2f9bff,
    colorDark: 0x1a5fb4,
    draw: (g, R) => {
      // el aro CLÁSICO de la carga (el mismo de fx/chargeFx.chargePreview, en pequeño) con la pelota encima
      const w = R * 1.5;
      const cy = R * 0.3;
      g.fillStyle(0x6ec1ff, 0.32).fillEllipse(0, cy, w, w * 0.36);
      g.lineStyle(R * 0.13, 0xd6f0ff, 0.95).strokeEllipse(0, cy, w, w * 0.36);
      g.lineStyle(R * 0.06, 0x6ec1ff, 0.8).strokeEllipse(0, cy, w * 1.14, w * 0.43);
      // pelota sobre el aro
      g.fillStyle(0x0a1638).fillCircle(0, -R * 0.12, R * 0.32);
      g.fillStyle(0xd7f53a).fillCircle(0, -R * 0.12, R * 0.25);
      g.lineStyle(2, 0xffffff, 0.9).beginPath().arc(-R * 0.07, -R * 0.12, R * 0.17, -0.9, 0.9).strokePath();
    },
  },
};

/**
 * Pantalla PERSONAJE (vertical): vitrina del personaje, nivel + XP, habilidades, poder del Inferno (selector) y Zona.
 * Mientras no haya base de datos el personaje es siempre Nxo (logic/Profile FORCED_SKIN).
 */
/** (03-12-2026, usuario) el poder está a la venta AHORA en la Tienda (la selección rota): botón EN TIENDA en vez de IR A LA TIENDA */
function inShopNow(id: string): boolean {
  const kind = id.split(':')[0] as ItemKind;
  return shopOffers(kind, Date.now(), getPlayer()).some((it) => it.id === id);
}


export class CustomizeScene extends Phaser.Scene {
  private guideOverlay?: Phaser.GameObjects.Container;
  private guideDefensiveRect?: { x: number; y: number; w: number; h: number };

  /** (25-11-2026, usuario) la guía de la tarjeta: DEFENSIVO (nivel 2) o ESPECIAL (nivel 4, recién desbloqueado) */
  private guideCard: 'defensive' | 'special' | 'ulti' | 'zone' | 'charge' = 'defensive';
  private focusDefensiveGuide(equipped: boolean) {
    this.guideOverlay?.destroy();
    const target = equipped ? { x: 54, y: 64, w: 78, h: 78 } : this.guideDefensiveRect;
    const tap = this.guideCard !== 'defensive' ? 'TOCA PARA EQUIPAR' : 'TOCA DEFENSIVO'; // (26-11-2026, usuario) sin repetir ESPECIAL DESBLOQUEADO (ya sale en el menú)
    // (cambio 984, usuario) nivel 8: la mano apunta al título ZONA (la esquina de abajo de la tarjeta es la fila de DERRIBAR)
    const handAt = !equipped && this.guideCard === 'zone' ? this.zoneTitleAt : undefined;
    if (target) this.guideOverlay = guideFocus(this, target, equipped ? 'VUELVE AL MENÚ' : tap, { textDy: equipped ? 34 : 0, handAt });
  }
  /** (cambio 984) centro (algo abajo a la derecha) del título ZONA de su tarjeta */
  private zoneTitleAt?: { x: number; y: number };

  /** (25-11-2026, usuario) tutorial: al equipar, la tarjeta DEFENSIVO se ve brillar sobre el opaco; luego VUELVE AL MENÚ */
  /** (27-11-2026, usuario) guía terminada (ya equipaste): solo queda VOLVER AL MENÚ; las tarjetas no abren nada */
  private guideDone = false;
  private equipDefensiveGuide() {
    this.guideDone = true;
    this.guideOverlay?.destroy();
    const t = this.guideDefensiveRect;
    const r = this.cardRects[this.guideCard];
    if (!t || !r) return this.focusDefensiveGuide(true);
    this.guideOverlay = guideFocus(this, t, '', { hand: false });
    this.time.delayedCall(200, () => this.playEquipFx(r, 8150));
    this.time.delayedCall(1500, () => this.focusDefensiveGuide(true));
  }
  /** tarjeta del INFERNO (se redibuja al elegir otro poder) */
  private infernoBox?: Phaser.GameObjects.Container;
  /** posición de las tarjetas equipables (para el efecto al equipar): style · color · charge · defensive · special · ulti */
  private cardRects: Record<string, { x: number; y: number; w: number; h: number }> = {};

  constructor() {
    super('Customize');
  }

  preload() {
    // Configure before queuing files: Phaser completes this preload before create().
    this.load.maxParallelDownloads = 2;
    releaseSceneTexturesOnExit(this); // (25-11-2026) sus imágenes propias se liberan al salir (ui/sceneTextures.ts)
    // (18-12-2026, usuario: "tardan mucho en cargarse") los EFECTOS de las demostraciones EN ACCIÓN ya NO se cargan aquí: van en segundo plano
    // al terminar de abrir (startDemoFxLoad); si se abre un diálogo antes, sale CARGANDO y se abre al estar listos (whenDemoFx)
    // La vitrina usa el retrato. Solo necesita la hoja frontal si falta el retrato.
    const skin = getProfile().skin;
    const portrait = portraitDef(skin);
    if (!portrait || !this.textures.exists(portrait.key)) queueNxoSpriteLoads(this.load, sheetsOf([[skin, 'front']]));
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (!this.textures.exists('icon-zona')) this.load.image('icon-zona', 'assets/icon-zona.webp');
    if (!this.textures.exists('personalizar-title')) this.load.image('personalizar-title', 'assets/personalizar-titulo.webp'); // (18-11-2026) título en imagen
    for (const k of ['estilos', 'efecto', 'cargando', 'mascotas']) if (!this.textures.exists(`personalizar-${k}`)) this.load.image(`personalizar-${k}`, `assets/personalizar-${k}.webp`);
    if (!this.textures.exists('mascota-conejo-bloqueado')) this.load.image('mascota-conejo-bloqueado', 'assets/mascotas/conejo-bloqueado.webp');
    if (!this.textures.exists('mascota-tuga-bloqueada')) this.load.image('mascota-tuga-bloqueada', 'assets/mascotas/tuga-bloqueada.webp');
    if (!this.textures.exists('mascota-morita-bloqueada')) this.load.image('mascota-morita-bloqueada', 'assets/mascotas/morita-bloqueada.webp');
    if (!this.textures.exists('mascota-pasita-bloqueada')) this.load.image('mascota-pasita-bloqueada', 'assets/mascotas/pasita-bloqueada.webp');
    if (!this.textures.exists('mascota-hamster-bloqueado')) this.load.image('mascota-hamster-bloqueado', 'assets/mascotas/hamster-bloqueado.webp');
    // (09-12-2026) JAMES y FLACA
    if (isDevMode() || isMascotaId(getPlayer().equipped.mascota) || petsUnlocked(getPlayer())) {
      for (const id of MASCOTA_IDS) { queueMascotaPerfil(this.load, id); queueMascotaQuieto(this.load, id); }
    } // (09-12-2026) las mismas texturas que el menú (la vitrina usa la de REPOSO)
    const emotes = BUTTON_ART.emotes;
    if (!this.textures.exists(emotes.key)) this.load.image(emotes.key, emotes.file);
    for (const art of Object.values(ABILITY_ART)) if (art && !this.textures.exists(art.key)) this.load.image(art.key, art.file);
    queueDefButtonArt(this.load); // (09-12-2026) botones de los DEFENSIVOS
    // la tarjeta de la ULTI muestra la bola del poder EQUIPADO: solo esa (las demás, con los efectos en segundo plano)
    const ulti = getProfile().inferno;
    if (ulti === 'apocalipsis') queueApocalipsisArt(this.load, true); // (13-12-2026) su icono es el meteorito
    else queueInfernoBallFor(this.load, ulti);
  }

  /** (18-12-2026) carga en segundo plano, por grupos y con prioridad (ui/demoFxLoader.ts) */
  private demoLoader?: DemoFxLoader;
  /** aviso CARGANDO (diálogo) mientras se espera */
  private loadingBox?: Phaser.GameObjects.Container;
  private loadingCancel?: () => void;

  /** Arma los grupos: 'ulti' (bolas), 'sprites' (personaje de espaldas y de frente), 'fx' (efectos y sonidos de las demos). */
  private startDemoFxLoad(skin: string) {
    const L = new DemoFxLoader(this);
    this.demoLoader = L;
    L.add(
      'ulti',
      () => {
        queueInfernoArt(this.load); // bolas de los poderes del INFERNO (selector de la ULTI)
        queueApocalipsisArt(this.load, true); // el meteorito de la ULTI APOCALIPSIS (su icono)
      },
      () => this.sys.isActive() && ensureBallAnims(this),
    );
    L.add(
      'sprites',
      () => queueNxoSpriteLoads(this.load, sheetsOf([[skin, 'back'], [skin, 'front']])), // la demo de ZONA usa el de frente
      () => this.sys.isActive() && registerNxoAnims(this),
    );
    L.add('fx', () => {
      queuePowerDemoFx(this.load); // efectos del partido que dibujan las demostraciones EN ACCIÓN (fx/powerDemo.ts)
      queueAuraSmoke(this.load); // humo de la pose de carga del ESPECIAL
      for (const [k, file] of [['cargando', 'mp3/cargando.mp3'], ['inferno-hit', 'mp3/inferno.mp3'], ['golpe-fuerte', 'mp3/golpe-fuerte.mp3']] as const) if (!this.cache.audio.exists(k)) this.load.audio(k, file);
    });
  }

  /** Para PowerDialog: ¿ya están los efectos de las demostraciones EN ACCIÓN? */
  demoFxReady(): boolean {
    return this.demoLoader?.isReady(DEMO_GROUPS) ?? true;
  }
  /**
   * Para PowerDialog: pide con PRIORIDAD lo que necesita una demostración (los efectos y lo que arme `queue`, p. ej. las hojas del personaje) y
   * llama `cb(true)` cuando `ready()` se cumple; `cb(false)` si algo falló o pasó el tope. Devuelve la función que cancela la espera.
   */
  demoLoad(ready: () => boolean, queue: () => void, cb: (ok: boolean) => void): () => void {
    const L = this.demoLoader;
    if (!L) {
      cb(ready());
      return () => undefined;
    }
    L.need(queue, DEMO_GROUPS);
    return L.waitFor(ready, cb, { groups: DEMO_GROUPS });
  }

  /** Abre un módulo con demostraciones: ya, y lo que usarán sus demos EN ACCIÓN pasa ADELANTE en la cola. `needs`: grupos sin los que no se abre. */
  private whenDemoFx(open: () => void, needs?: string[]) {
    this.demoLoader?.need(undefined, DEMO_GROUPS);
    if (!needs) return open();
    this.openWhenLoaded(open, { groups: needs });
  }

  /**
   * (18-12-2026, usuario: "si entro a otro módulo que aún no carga, que pase adelante y se muestre en cuanto llegue; nunca un cargando eterno")
   * Abre un módulo YA si lo suyo está cargado; si no, lo pide con PRIORIDAD (delante de lo que carga en el fondo) y muestra CARGANDO con el avance
   * real hasta que llega. Si algo falla o pasa el tope, el módulo se abre igual (usa sus dibujos de respaldo).
   */
  private openWhenLoaded(open: () => void, o: { groups?: string[]; queue?: () => void; ready?: () => boolean; timeoutMs?: number }) {
    const L = this.demoLoader;
    const groups = o.groups ?? [];
    const ready = o.ready ?? (() => L?.isReady(groups) ?? true);
    if (!L || ready()) {
      if (L && o.queue) L.need(o.queue); // (lo que aún falte, igual adelante)
      return open();
    }
    if (this.loadingBox || this.openPending) return;
    L.need(o.queue, groups);
    // (usuario: "es importante no perder fluidez: si es 1 s para abrir, que no salga el CARGANDO") durante el primer segundo NO se muestra nada
    // (la escena sigue fluida y los toques a otras cosas se ignoran con openPending); pasado ese tiempo, el aviso explica qué pasa. Solo
    // espera lo que ESTE módulo necesita (`groups`), nunca lo demás que cargue en el fondo
    const GRACE_MS = 1000;
    this.openPending = true;
    let box: LoadingSpinner | undefined;
    let bar: Phaser.Time.TimerEvent | undefined;
    let graceTimer: Phaser.Time.TimerEvent | undefined;
    let cancelled = false;
    let finished = false; // ya se abre: cerrar el aviso no cuenta como cancelar
    const t0 = this.time.now;
    const finishOpen = () => {
      this.openPending = false;
      if (this.sys.isActive() && !cancelled) open();
    };
    const cancel = L.waitFor(
      ready,
      () => {
        graceTimer?.remove(false);
        if (!box) return finishOpen(); // llegó antes del segundo: se abre sin pantalla de carga
        finishing = true; // con el aviso a la vista: la barra se llena y recién abre
      },
      { groups, timeoutMs: o.timeoutMs ?? 15000 },
    );
    let finishing = false;
    graceTimer = this.time.delayedCall(GRACE_MS, () => {
      if (cancelled || ready()) return;
      this.loadingCancel = undefined; // (showLoading cierra el aviso anterior: que no cancele esta espera)
      box = this.showLoading(() => {
        cancelled = true;
        cancel();
      });
      this.loadingCancel = cancelLoad;
      let shown = 0;
      let closing = false;
      box.setProgress(0);
      const boxRoot = this.loadingBox;
      bar = this.time.addEvent({
        delay: 30,
        loop: true,
        callback: () => {
          if (closing) return;
          const target = finishing ? 1 : L.progress(groups);
          shown += (target - shown) * (finishing ? 0.45 : 0.25);
          if (finishing && shown > 0.985) {
            closing = true;
            box?.setProgress(1);
            this.time.delayedCall(110, () => {
              if (this.loadingBox !== boxRoot) return; // VOLVER mientras se llenaba
              finished = true;
              this.hideLoading();
              finishOpen();
            });
            return;
          }
          box?.setProgress(shown);
          if (!finishing && this.time.now - t0 > 5000) box?.setLabel('CONEXIÓN LENTA');
        },
      });
    });
    const cancelLoad = () => {
      if (!finished) cancelled = true;
      this.openPending = false;
      graceTimer?.remove(false);
      bar?.remove(false);
      cancel();
    };
    this.loadingCancel = cancelLoad;
  }
  /** hay un módulo esperando su carga (todavía sin aviso): ignora otro toque a un módulo */
  private openPending = false;
  /** Diálogo CARGANDO (tapa los toques). `onCancel`: VOLVER deja de esperar. */
  private showLoading(onCancel: () => void): LoadingSpinner {
    this.hideLoading();
    const W = this.scale.width;
    const H = this.scale.height;
    const box = this.add.container(0, 0).setDepth(9500);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x020817, 0.72).setInteractive();
    const pw = Math.min(420, W - 60);
    const ph = 250;
    const g = this.add.graphics();
    g.fillStyle(0x0a1638, 1).fillRoundedRect(W / 2 - pw / 2 - 4, H / 2 - ph / 2 - 4, pw + 8, ph + 8, 26);
    g.fillStyle(0x1d3a8a, 1).fillRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 22);
    const spinner = addLoadingSpinner(this, W / 2, H / 2 - 30, 'CARGANDO', { size: 74, bar: true });
    const cancel = this.add.text(W / 2, H / 2 + ph / 2 - 30, 'VOLVER', { fontFamily: FONT, fontSize: '18px', color: '#cfe0ff' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    cancel.on('pointerup', () => {
      onCancel();
      this.hideLoading();
    });
    box.add([dim, g, spinner, cancel]);
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 160 });
    this.loadingBox = box;
    return spinner;
  }
  private hideLoading() {
    this.loadingCancel?.();
    this.loadingCancel = undefined;
    this.loadingBox?.destroy();
    this.loadingBox = undefined;
  }


  create(data?: { characterChanged?: boolean }) {
    registerNxoAnims(this);
    const selectedSkin = getProfile().skin;
    const W = this.scale.width;
    const H = this.scale.height;
    restartOnResize(this);
    installTapSound(this); // clic de interfaz en cada botón / diálogo
    this.cardRects = {};
    this.guideDone = false;
    this.petsUnlockLock = undefined;
    this.petsGuideTimer = undefined;
    // (09-12-2026, usuario) llegó a LIGA PLATA (1v1 o 2v2): las MASCOTAS quedan desbloqueadas en el perfil, para siempre
    commit((s) => ({ ok: true, state: syncPetsUnlock(s) }));
    this.infernoBox = undefined; // la escena se reinicia (p. ej. al subir un atributo de Zona)
    ensureBallAnims(this);
    this.openPending = false;
    this.loadingBox = undefined; // (la escena se reinicia: el aviso anterior ya no existe)
    this.startDemoFxLoad(selectedSkin); // (18-12-2026) efectos de las demostraciones EN ACCIÓN, en segundo plano
    if (!data?.characterChanged) this.cameras.main.fadeIn(200, 0, 0, 0);
    stadiumBg(this, 0.55);
    const p = getProfile();

    const back = () => {
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    };

    // ---------------------------------------------------------------- cabecera
    const headY = 64;
    backButton(this, 54, headY, back);
    // RAYOS acumulados (se gastan en los atributos de la ZONA), arriba a la derecha como los contadores del menú
    const raysW = this.raysPill(W - 22, headY);
    // que no choque con el botón volver (borde derecho ≈ 86 px) ni con el contador de rayos
    const maxTitleW = W - 2 * Math.max(100, raysW + 34);
    // (18-11-2026) título en imagen (mismo estilo que TIENDA y LIGA: personalizar-titulo.webp, 3:1); sin ella, el texto de antes
    if (this.textures.exists('personalizar-title')) {
      const titleW = Math.min(300, maxTitleW);
      this.add.image(W / 2, headY - 3, 'personalizar-title').setDisplaySize(titleW, titleW / 3);
    } else {
      const title = this.add.text(W / 2, headY, 'PERSONALIZAR', { fontFamily: FONT, fontSize: '42px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(2);
      if (title.width > maxTitleW) title.setScale(maxTitleW / title.width);
    }

    // reparto vertical (de arriba abajo, medidas fijas); la vitrina usa lo que sobra
    // la vitrina arranca pegada al título (el retrato empieza ~30 px más abajo por su margen); el alto que gana el
    // personaje al subir se reparte entre las tarjetas de habilidades (ver `abExtra`)
    const TOP = 80;
    // cuadrícula de 3 filas × 2 columnas, todas con la misma separación (GRID_GAP): fila 1 EFECTO PELOTA | CARGANDO GOLPE,
    // fila 2 las dos habilidades equipadas (DASH | SMASH), fila 3 INFERNO | ZONA
    // (11-11-2026) arriba una fila de 4 cosméticos (ESTILOS · EFECTO PELOTA · CARGANDO GOLPE · MASCOTAS) y debajo el título
    // HABILIDADES con DEFENSIVO | ESPECIAL y ULTI | ZONA
    const L = { gapHero: 14, level: 78, gapA: 22, passive: 92, gapP: 22, cosmetic: 136, cosToTitle: 40, titleToCard: 28, ability: 104, abilityGap: GRID_GAP, gapFeatures: GRID_GAP, features: 270, gapC: 18, play: 0, bottom: 52 };
    // NIVEL MÁXIMO: sin tarjeta de nivel en la lista (sale como pastilla pequeña sobre el nombre, en la vitrina) y todo su
    // alto se reparte entre las dos filas de tarjetas de habilidades (el resto del reparto no cambia)
    // (27-11-2026, usuario) el NIVEL DE LA CUENTA ya no sale en PERSONALIZAR (la pasiva sube con el personaje): sin tarjeta de nivel, siempre
    {
      const freed = L.level + (L.gapA - 8);
      L.level = 0;
      L.gapA = 8;
      L.ability += Math.floor(freed / 2);
    }
    const below =
      L.gapHero + L.level + L.gapA + L.passive + L.gapP + L.cosmetic + L.cosToTitle + L.titleToCard + L.ability + L.gapFeatures + L.features + L.gapC + L.play + L.bottom;
    const free = H - TOP - below;
    let heroH = Phaser.Math.Clamp(free, 240, 392);
    let spare = Math.max(0, free - heroH);
    // primero ganan alto las tarjetas (cosméticos y habilidades, hasta +40 px cada fila), luego el personaje, y lo que sobre
    // es aire
    const abExtra = Math.min(Math.floor(spare / 2), 40);
    L.ability += abExtra;
    L.cosmetic += abExtra;
    spare -= abExtra * 2;
    const grow = Math.min(560 - heroH, spare);
    heroH += grow;
    const extra = spare - grow; // pantallas muy altas: aire repartido arriba y antes de JUGAR

    // ---------------------------------------------------------------- vitrina
    const feetY = TOP + extra * 0.5 + heroH;
    // el personaje y su pedestal van SHOWCASE_LIFT px más arriba: la elipse del pedestal (70 px de alto, centrada en los
    // pies) ya no pisa la tarjeta de NIVEL; el personaje se achica un poco para no acercarse al título
    const SHOWCASE_LIFT = 38;
    this.showcase(W, TOP, feetY - SHOWCASE_LIFT, heroH - SHOWCASE_LIFT * 0.5, p.skin as SkinId);

    let y = feetY + L.gapHero;
    y += L.level + L.gapA;

    // ---------------------------------------------------------------- PASIVA del personaje (barra de maestría, docs/MAESTRIAS.md)
    this.masteryBar(W, y, L.passive, p.skin);
    y += L.passive + L.gapP;

    // ---------------------------------------------------------------- cosméticos
    const rowC = y;
    this.cosmeticRow(W, rowC, L.cosmetic, p.skin as SkinId);

    // ---------------------------------------------------------------- habilidades
    y += L.cosmetic + L.cosToTitle;
    this.sectionTitle(W, y, 'HABILIDADES');
    const row2 = y + L.titleToCard;
    p.abilities.forEach((id, i) => this.abilityCard(W, row2, L.ability, i as 0 | 1, ABILITIES[id]));
    const state = getPlayer();
    const gStep = isDevMode() ? null : guidedStep(state.level, state.tutorial);
    if (gStep === 'defensive' || gStep === 'special') {
      // (25-11-2026, usuario) nivel 4: lo mismo con el ESPECIAL (smash)
      this.guideCard = gStep;
      const want = gStep === 'defensive' ? 'dash' : 'smash';
      const col = gridCol(W, p.abilities[0] === want ? 0 : 1);
      this.guideDefensiveRect = { x: col.x + col.w / 2, y: row2 + L.ability / 2, w: col.w, h: L.ability };
      this.focusDefensiveGuide(false);
    }
    y += L.titleToCard + L.ability + L.gapFeatures;
    this.featureCards(W, y, L.features);
    // (27-11-2026, usuario) nivel 6: la guía va a la tarjeta de la ULTI (igual que el ESPECIAL del nivel 4)
    if ((gStep === 'ulti' && this.cardRects.ulti) || (gStep === 'zone' && this.cardRects.zone) || (gStep === 'charge' && this.cardRects.charge)) {
      // (27-11-2026, usuario) nivel 8: también la ZONA; (03-12-2026, usuario) nivel 10: CARGANDO GOLPE
      this.guideCard = gStep;
      const r = this.cardRects[this.guideCard];
      this.guideDefensiveRect = { x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h }; // cardRects: esquina; la guía: centro
      this.focusDefensiveGuide(false);
    }
    // bloqueos por nivel (domain/unlocks.ts): DEFENSIVO 2 · ESPECIAL 4 · ULTI 6 · ESTILOS 8 · EFECTO PELOTA 10 · CARGANDO 12 · ZONA 15
    // (el saque con efecto sigue bloqueado hasta el 15 en el partido; ya no tiene tarjeta)
    {
      const c0 = gridCol(W, 0);
      const c1 = gridCol(W, 1);
      p.abilities.forEach((id, i) => {
        const c = i === 0 ? c0 : c1;
        this.lockCard(c.x, row2, c.w, L.ability, id === 'dash' ? 'defensive' : 'special');
      });
      this.lockCard(c0.x, y, c0.w, L.features, 'ulti');
      this.lockCard(c1.x, y, c1.w, L.features, 'zone');
    }
    y += L.features + L.gapC + extra * 0.5;

    // venimos de equipar algo (la escena se reinició): la tarjeta brilla y su icono entra de nuevo
    const justEquipped = this.registry.get('custom.equipped') as string | undefined;
    this.registry.remove('custom.equipped');
    if (justEquipped && this.cardRects[justEquipped]) this.time.delayedCall(260, () => this.playEquipFx(this.cardRects[justEquipped]));
    // (09-12-2026, usuario) MASCOTAS recién desbloqueadas: se abre su candado y sale la mano (una vez)
    if (this.petsUnlockLock) this.time.delayedCall(500, () => this.playPetsUnlock());
  }

  /** Reinicia la pantalla para mostrar lo equipado; al volver, playEquipFx hace brillar la tarjeta id. */
  private restartEquipped(id: string) {
    this.registry.set('custom.equipped', id);
    markSceneRestart(this);
    this.scene.restart();
  }

  /**
   * EFECTO AL EQUIPAR sobre la tarjeta: destello blanco, borde dorado que late, anillo que se expande, chispas que saltan
   * del borde y, con ellas, el icono y los textos de la tarjeta entran de nuevo con rebote (se ve el cambio).
   */
  private playEquipFx(r: { x: number; y: number; w: number; h: number }, depth = 59) {
    if (!this.sys.isActive()) return;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const GOLD = 0xffd23f;
    const RAD = 16;
    // icono y textos de la tarjeta: entran de nuevo (escala desde 0,3 con rebote)
    for (const o of this.children.list) {
      if (!(o instanceof Phaser.GameObjects.Image || o instanceof Phaser.GameObjects.Text)) continue; // (los Container escalan desde la esquina de la pantalla: se quedan fuera)
      const b = (o as Phaser.GameObjects.Image).getBounds();
      if (b.centerX < r.x || b.centerX > r.x + r.w || b.centerY < r.y || b.centerY > r.y + r.h || b.width > r.w) continue;
      const sx = (o as Phaser.GameObjects.Image).scaleX;
      const sy = (o as Phaser.GameObjects.Image).scaleY;
      this.tweens.add({ targets: o, scaleX: { from: sx * 0.3, to: sx }, scaleY: { from: sy * 0.3, to: sy }, duration: 460, ease: 'Back.easeOut' });
    }
    // destello blanco sobre toda la tarjeta
    const flash = this.add.graphics().setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
    flash.fillStyle(0xffffff, 0.6).fillRoundedRect(r.x, r.y, r.w, r.h, RAD);
    this.tweens.add({ targets: flash, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    // borde dorado brillante que late dos veces y se apaga
    const edge = this.add.graphics().setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD);
    edge.lineStyle(10, GOLD, 0.35).strokeRoundedRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, RAD + 2);
    edge.lineStyle(4, 0xfff6c8, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, RAD);
    this.tweens.add({ targets: edge, alpha: { from: 1, to: 0.25 }, duration: 260, yoyo: true, repeat: 1, onComplete: () => this.tweens.add({ targets: edge, alpha: 0, duration: 420, onComplete: () => edge.destroy() }) });
    // anillo que se expande desde la tarjeta
    const ring = this.add.graphics({ x: cx, y: cy }).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    ring.lineStyle(5, GOLD, 0.9).strokeRoundedRect(-r.w / 2, -r.h / 2, r.w, r.h, RAD);
    this.tweens.add({ targets: ring, scale: 1.28, alpha: 0, duration: 620, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    // chispas que salen del borde
    for (let i = 0; i < 12; i++) {
      const side = Math.random();
      const px = r.x + Math.random() * r.w;
      const py = side < 0.5 ? r.y : r.y + r.h;
      const star = this.add.star(px, py, 4, 2, 7, i % 2 ? GOLD : 0xffffff).setDepth(depth + 3).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4);
      this.tweens.add({ targets: star, y: py + (py === r.y ? -1 : 1) * Phaser.Math.Between(14, 38), x: px + Phaser.Math.Between(-16, 16), scale: 1.1, alpha: 0, angle: 140, duration: Phaser.Math.Between(500, 800), delay: Phaser.Math.Between(0, 220), ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    }
  }

  // ================================================================ piezas

  /**
   * Tarjeta de una habilidad aún BLOQUEADA por nivel (domain/unlocks.ts): velo oscuro, candado y "NIVEL n". Tocarla solo
   * avisa (no abre su diálogo). No hace nada si ya está desbloqueada.
   */
  private lockCard(x: number, y: number, w: number, h: number, key: UnlockKey, r = 18) {
    if (isUnlocked(key, getPlayer().level)) return;
    const g = this.add.graphics().setDepth(5);
    g.fillStyle(0x02060f, 0.72).fillRoundedRect(x, y, w, h, r);
    g.lineStyle(2, 0x3a4666, 1).strokeRoundedRect(x, y, w, h, r);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const lk = this.add.graphics({ x: cx, y: cy - 12 }).setDepth(6);
    lk.lineStyle(4, 0xc8d2ea, 1).beginPath().arc(0, -6, 9, Math.PI, 0).strokePath();
    lk.lineBetween(-9, -6, -9, 1).lineBetween(9, -6, 9, 1);
    lk.fillStyle(0xc8d2ea, 1).fillRoundedRect(-13, 0, 26, 19, 5);
    lk.fillStyle(0x02060f, 1).fillCircle(0, 8, 3);
    // "DESBLOQUEA" + "NIVEL n" (dos líneas: cabe también en las tarjetas pequeñas de los cosméticos)
    const t = this.add
      .text(cx, cy + 30, `DESBLOQUEA
${unlockLabel(key)}`, { fontFamily: FONT, fontSize: '16px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 4, align: 'center' })
      .setOrigin(0.5)
      .setLineSpacing(-2)
      .setDepth(6);
    if (t.width > w - 10) t.setScale((w - 10) / t.width);
    const hit = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true }).setDepth(7);
    hit.on('pointerup', () => this.toast(`Se desbloquea en el ${unlockLabel(key)}`));
  }

  /** Panel con el lenguaje del menú: sombra, halo, cuerpo marino, brillo superior y borde neón. */
  private card(x: number, y: number, w: number, h: number, opts: { line?: number; glow?: number; r?: number } = {}) {
    const { line = NEON, glow = 0.18, r = 20 } = opts;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, w, h, r);
    if (glow) g.lineStyle(8, line, glow).strokeRoundedRect(x, y, w, h, r);
    g.fillStyle(NAVY, 0.94).fillRoundedRect(x, y, w, h, r);
    g.fillStyle(0x1b2d5c, 0.45).fillRoundedRect(x + 3, y + 3, w - 6, Math.min(h * 0.45, 40), { tl: r - 3, tr: r - 3, bl: 0, br: 0 });
    g.lineStyle(3, line, 1).strokeRoundedRect(x, y, w, h, r);
    return g;
  }

  private sectionTitle(W: number, y: number, label: string) {
    const t = this.add.text(W / 2, y, label, { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(3);
    const g = this.add.graphics();
    const half = t.width / 2 + 18;
    g.lineStyle(2, NEON, 0.7).lineBetween(40, y, W / 2 - half, y).lineBetween(W / 2 + half, y, W - 40, y);
  }

  /** Personaje grande sobre un pedestal de luz, con su nombre. */
  private showcase(W: number, top: number, feetY: number, heroH: number, skin: SkinId) {
    const cx = W / 2;
    // haz de luz detrás
    const beam = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const beamTop = top + 26; // debajo del título
    beam.fillStyle(NEON, 0.1).fillTriangle(cx - 60, beamTop, cx + 60, beamTop, cx + 230, feetY);
    beam.fillTriangle(cx - 60, beamTop, cx - 230, feetY, cx + 230, feetY);
    // pedestal: anillos neón
    // (09-12-2026, usuario) con MASCOTA equipada el pedestal es un 30 % más ancho (cabe la mascota); se anima solo al equiparla o quitarla
    const PED_W = 330;
    const hasPet = !!getPlayer().equipped.mascota;
    const petToggled = this.registry.get('custom.equipped') === 'mascota'; // recién equipada / quitada (restartEquipped)
    const pedW = hasPet ? PED_W * 1.3 : PED_W;
    const ped = this.add.graphics();
    // (15-11-2026) un solo círculo en el suelo: se quitó el anillo interior
    const glow = this.add.ellipse(cx, feetY, PED_W, 70, NEON, 0.25).setBlendMode(Phaser.BlendModes.ADD);
    const drawPed = (w: number) => {
      ped.clear();
      ped.fillStyle(0x05112c, 0.75).fillEllipse(cx, feetY, w, 70);
      ped.lineStyle(4, NEON, 0.9).strokeEllipse(cx, feetY, w, 70);
      glow.setSize(w, 70);
    };
    if (petToggled) {
      const from = hasPet ? PED_W : PED_W * 1.3;
      drawPed(from);
      this.tweens.addCounter({ from, to: pedW, duration: 480, delay: 120, ease: hasPet ? 'Back.easeOut' : 'Cubic.easeOut', onUpdate: (tw) => drawPed(tw.getValue() ?? pedW) });
    } else drawPed(pedW);
    this.tweens.add({ targets: glow, alpha: { from: 0.15, to: 0.45 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // el retrato se centra por su caja (incluye la raqueta a la derecha): se corre para centrar el CUERPO
    const bodyShift = heroH * 0.08;
    const hero: Phaser.GameObjects.Image | Character =
      addPortrait(this, skin, cx + bodyShift, feetY + 6, heroH * 0.94) ??
      new Character(this, cx, feetY, playerLook(skin), 'front').setScale((heroH * 0.9) / 150);
    this.tweens.add({ targets: hero, y: hero.y - 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // (09-12-2026, usuario) MASCOTA equipada: a la DERECHA del personaje, sentada en el pedestal, del alto de su rodilla al pie
    const petObj = addPetIdle(this, getPlayer().equipped.mascota); // (09-12-2026, usuario) la mascota en REPOSO (animada), no el perfil quieto
    if (petObj) {
      const box = portraitDef(skin)?.box;
      const visH = heroH * 0.94;
      const visW = box && hero instanceof Phaser.GameObjects.Image ? (box.x1 - box.x0) * hero.scaleX : visH * 0.6;
      const pet = placePetBeside(petObj, cx, feetY + 6, visW, visH);
      pet.x -= visW * 0.1; // (09-12-2026, usuario) un poco más a la izquierda, más pegada al personaje
      addPetShadow(this, pet.setDepth(0.02), 0x000000, 0.35); // (09-12-2026, usuario) su sombra en el pedestal (no flota)
      // (09-12-2026, usuario) flota con el personaje (mismo vaivén, sincronizado)
      this.tweens.add({ targets: pet, y: pet.y - 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // ESTILO DE COLOR elegido (fx/CharColorFx.ts): la vitrina ya lo muestra
    applyCharColor(hero, getProfile().color, skin);

    // GIRO 2D del personaje (solo 2 vistas: derecha / izquierda, la misma imagen espejada; sin efecto 3D):
    //  - ARRASTRAR hacia un lado: el personaje sigue el dedo (se desliza y se inclina un poco) y mira hacia ese lado
    //  - al soltar vuelve al centro con un rebote y se queda mirando hacia donde lo llevaste
    //  - un toque sin arrastrar: cambia de lado
    // El cuerpo se mantiene centrado (el retrato lleva la raqueta a un lado, por eso `bodyShift` también se espeja).
    if (hero instanceof Phaser.GameObjects.Image) {
      let facingLeft = false;
      let down = false;
      let moved = false;
      let startX = 0;
      let back: Phaser.Tweens.Tween | null = null;
      const baseX = () => cx + (facingLeft ? -bodyShift : bodyShift);
      const face = (left: boolean) => {
        facingLeft = left;
        hero.setFlipX(left);
      };
      hero.setInteractive({ useHandCursor: true });
      hero.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
        down = true;
        moved = false;
        startX = ptr.x;
        back?.stop(); // (no se usa killTweensOf: mataría también el vaivén de arriba/abajo)
      });
      const onMove = (ptr: Phaser.Input.Pointer) => {
        if (!down) return;
        const dx = ptr.x - startX;
        if (Math.abs(dx) > 10) moved = true;
        if (!moved) return;
        if (dx < 0 !== facingLeft) face(dx < 0);
        hero.x = baseX() + Phaser.Math.Clamp(dx, -60, 60) * 0.5; // sigue el dedo (poco)
        hero.setAngle(Phaser.Math.Clamp(dx, -60, 60) * 0.12); // y se inclina hacia ese lado
      };
      const onUp = () => {
        if (!down) return;
        down = false;
        if (!moved) {
          // toque: cambia de lado y da un saltito lateral
          face(!facingLeft);
          hero.x = baseX() + (facingLeft ? 18 : -18);
        }
        back = this.tweens.add({ targets: hero, x: baseX(), angle: 0, duration: 260, ease: 'Back.easeOut' });
      };
      this.input.on('pointermove', onMove);
      this.input.on('pointerup', onUp);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.input.off('pointermove', onMove);
        this.input.off('pointerup', onUp);
      });
    }
    // placa con el nombre del personaje (abajo a la izquierda de la vitrina)
    const name = skinById(skin).name.toUpperCase();
    const px = 40;
    const py = feetY - 70;
    // (14-12-2026, usuario) la MISMA card que CAMBIAR PERSONAJE y REACCIONES (tamaño, forma, relleno y borde: showcaseActions), sin ícono y con el nombre
    // centrado (antes 170 × 58 y letra de 32 px)
    const pw = SHOWCASE_CARD.w;
    const ph = SHOWCASE_CARD.h;
    const plate = this.add.graphics();
    const shape = roundedPoly([[px + 10, py], [px + pw, py], [px + pw - 10, py + ph], [px, py + ph]], 12);
    plate.fillStyle(NAVY, 0.92).fillPoints(shape, true);
    plate.lineStyle(3, NEON, 1).strokePoints(shape, true, true);
    const nameT = this.add.text(px + pw / 2, py + ph / 2, name, { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(1.5);
    refitWhenFontsReady(nameT, () => nameT.setScale(Math.min(1, (pw - 32) / nameT.width)));

    // (09-12-2026, usuario) CON MASCOTA (fuera del tutorial): la mascota va a la derecha del personaje, así que CAMBIAR PERSONAJE y REACCIONES pasan a la
    // izquierda, sobre la placa del nombre (REACCIONES justo encima). Sin mascota o en el tutorial, como siempre (a la derecha)
    const pl = getPlayer();
    const eqPet = pl.equipped.mascota;
    const petLeft = isMascotaId(eqPet) && (this.textures.exists(petArt(eqPet).quieto) || this.textures.exists(petArt(eqPet).perfil)) && (isDevMode() || !guidedStep(pl.level, pl.tutorial));
    this.showcaseActions(W - 40, py + ph / 2, skin, petLeft ? { x: px, top: py } : undefined);

    // (el color del personaje se elige en la tarjeta ESTILOS, debajo)
  }

  /** Columna `i` de la fila de cosméticos. */
  private cosCol(W: number, i: number) {
    const gap = 10;
    const w = (W - 60 - gap * 3) / 4;
    return { x: 30 + i * (w + gap), w };
  }

  /** Fila de cosméticos. */
  private cosmeticRow(W: number, y: number, h: number, skin: SkinId) {
    // (27-11-2026, usuario) orden por nivel de desbloqueo: CARGANDO GOLPE (10) · EFECTO PELOTA (12) · ESTILOS (14) · MASCOTAS
    const sc = this.cosCol(W, 2);
    // su dibujo es más alto y estrecho que el de las otras: se achica para que se vea del mismo tamaño
    this.miniCard(sc, y, h, 0xff8fc4, 'personalizar-estilos', () => this.openColorDialog(skin), 0.72, 'color');
    this.lockCard(sc.x, y, sc.w, h, 'styles', 16);
    const ec = this.cosCol(W, 1);
    this.miniCard(ec, y, h, styleLook((getPlayer().equipped.style ?? 'classic') as StyleId).color, 'personalizar-efecto', () => this.whenDemoFx(() => this.openStyleDialog()), 1, 'style');
    this.lockCard(ec.x, y, ec.w, h, 'trail', 16);
    // CARGANDO GOLPE (bloqueada hasta su nivel, como la habilidad)
    const cc = this.cosCol(W, 0);
    this.miniCard(cc, y, h, PASSIVES.charge.color, 'personalizar-cargando', () => this.whenDemoFx(() => this.openChargeDialog()), 1, 'charge');
    this.lockCard(cc.x, y, cc.w, h, 'charge', 16);
    const mc = this.cosCol(W, 3);
    // (09-12-2026, usuario) MASCOTAS: se abren en LIGA PLATA (1v1 o 2v2, domain/pets.ts; para siempre). Antes, candado "LIGA PLATA" y un aviso corto.
    // En modo desarrollo, siempre abiertas. Su dibujo (y el texto MASCOTAS) va un poco más arriba (-6)
    const pl = getPlayer();
    const open = isDevMode() || petsUnlocked(pl);
    this.miniCard(mc, y, h, 0xffc42e, 'personalizar-mascotas', () => (open ? this.whenDemoFx(() => this.openPetDialog()) : this.toast(PETS_LOCKED_MSG)), 0.9, 'mascota', -6);
    // recién desbloqueadas (primera vez en PERSONALIZAR tras llegar a PLATA, sin otra guía en curso): el candado se dibuja para abrirse (playPetsUnlock)
    const fresh = !isDevMode() && open && !(pl.tutorial ?? []).includes(GUIDE.pets) && !guidedStep(pl.level, pl.tutorial);
    if (!open || fresh) {
      const lock = this.lockOverlay(mc.x, y, mc.w, h, 'LIGA PLATA', PETS_LOCKED_MSG);
      if (fresh) this.petsUnlockLock = { ...lock, rect: { x: mc.x, y, w: mc.w, h } };
    }
  }

  /** la mano de MASCOTAS por salir (se cancela si ya se tocó la card) */
  private petsGuideTimer?: Phaser.Time.TimerEvent;
  /** candado de la card MASCOTAS que se abre al entrar (recién desbloqueadas); undefined = nada que animar */
  private petsUnlockLock?: { objs: Phaser.GameObjects.GameObject[]; lock: Phaser.GameObjects.Graphics; hit: Phaser.GameObjects.Zone; rect: { x: number; y: number; w: number; h: number } };

  /**
   * (09-12-2026, usuario) MASCOTAS DESBLOQUEADAS (una vez): el candado tiembla, salta y se va girando, el velo se apaga, la card brilla y rebota
   * (playEquipFx, el mismo efecto que al equipar) y sale la mano con "¡MASCOTAS!" / "Toca para elegir tu mascota" (guideFocus, estilo de las guías).
   */
  private playPetsUnlock() {
    const u = this.petsUnlockLock;
    this.petsUnlockLock = undefined;
    if (!u || !this.sys.isActive()) return;
    commit((s) => markTutorialSeen(s, GUIDE.pets));
    u.hit.destroy(); // la card ya abre MASCOTAS
    const lk = u.lock;
    const rest = u.objs.filter((o) => o !== lk);
    sfx(this, 'equipar', 0.8);
    this.tweens.add({
      targets: lk, angle: { from: -14, to: 14 }, duration: 70, yoyo: true, repeat: 3, ease: 'Sine.easeInOut',
      onComplete: () => {
        lk.setAngle(0);
        this.tweens.add({ targets: lk, y: lk.y - 46, scale: 1.5, angle: 200, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => lk.destroy() });
        this.tweens.add({ targets: rest, alpha: 0, duration: 360, onComplete: () => rest.forEach((o) => o.destroy()) });
        this.time.delayedCall(140, () => this.playEquipFx(u.rect));
        const r = u.rect;
        this.petsGuideTimer = this.time.delayedCall(900, () => {
          this.petsGuideTimer = undefined;
          if (!this.sys.isActive()) return;
          this.guideOverlay?.destroy();
          this.guideOverlay = guideFocus(this, { x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h }, '¡MASCOTAS!', { big: true, sub: 'Toca para elegir tu mascota', fadeMs: 300 });
        });
      },
    });
  }

  private openPetDialog(loaded = false) {
    if (this.guideDone) return; // (tras equipar en la guía del tutorial: solo VOLVER AL MENÚ)
    if (!isDevMode() && !petsUnlocked(getPlayer())) return this.toast(PETS_LOCKED_MSG);
    // (18-12-2026) EN ACCIÓN: la mascota corre junto al personaje y hace su DEFENSIVO (esas hojas solo las carga el partido): se piden YA, delante
    // de lo que carga en el fondo, mientras se mira la primera página
    const queueDemo = () => {
      for (const id of MASCOTA_IDS) queueMascotaCorriendo(this.load, id);
      queueMascotaDefensivo(this.load);
    };
    // las fotos de las mascotas (antes, si no estaban, el toque no hacía nada): CARGANDO con prioridad y se abre al llegar
    const photos = () => MASCOTA_IDS.every((id) => this.textures.exists(PET_ART[id].perfil) && this.textures.exists(PET_ART[id].quieto));
    if (!loaded && !photos()) {
      this.openWhenLoaded(() => this.openPetDialog(true), {
        ready: photos,
        queue: () => {
          for (const id of MASCOTA_IDS) {
            queueMascotaPerfil(this.load, id);
            queueMascotaQuieto(this.load, id);
          }
          queueDemo();
        },
      });
      return;
    }
    if (!this.textures.exists(PET_ART.perro.perfil)) return this.toast('NO SE PUDO CARGAR. INTENTA DE NUEVO');
    // la guía de MASCOTAS recién desbloqueadas termina al tocar la card (también si aún no salía la mano)
    this.petsGuideTimer?.remove(false);
    this.petsGuideTimer = undefined;
    this.guideOverlay?.destroy();
    this.guideOverlay = undefined;
    // MODO DESARROLLO: todo abierto (equipMascota exige el desbloqueo: se guarda aquí)
    if (isDevMode()) commit((s) => devUnlockPets(s));
    if (MASCOTA_IDS.some((id) => !this.textures.exists(PET_ART[id].corriendo) || !petDefReady(this, id))) {
      if (this.demoLoader) this.demoLoader.need(queueDemo);
      else {
        queueDemo();
        if (!this.load.isLoading()) this.load.start();
      }
    }
    // (09-12-2026, usuario) JAMES (perro) y FLACA (gata). Cada una con su DEFENSIVO (EMBESTIDA defensive:perro, COLETAZO defensive:flaca): se compra y
    // se asigna SOLO aquí. `cur` = la mascota del hueco que se está viendo (los botones de COMPRAR / ASIGNAR son de la suya)
    let cur: MascotaId = isMascotaId(getPlayer().equipped.mascota) ? getPlayer().equipped.mascota! : 'perro';
    const defOf = (id: MascotaId) => PET_DEFENSIVE[id];
    const itemOf = (id: MascotaId) => shopItem(itemId.defensive(defOf(id)));
    const petItem = itemOf('perro'); // (todos los DEFENSIVOS de mascota cuestan lo mismo: PET_DEFENSIVE_PRICE)
    /** COMPRAR la MASCOTA (aparte de su DEFENSIVO); lo cobra el servidor (mascota.adoptar) */
    const petBuy = (id: MascotaId) => {
      const it = shopItem(itemId.mascota(id));
      if (!it) return undefined;
      return {
        price: priceFor(it, getPlayer().level, getPlayer().owned),
        clp: it.clp,
        onCash: () => {
          const res = playOp('mascota.adoptar', [id]);
          if (!res.ok) {
            slideAlert(this, res.error === 'not_enough_cash' ? 'No tienes dinero suficiente' : 'No se pudo comprar');
            return false;
          }
          sfx(this, 'equipar');
          return true;
        },
        onReal: () => slideAlert(this, 'Pago con dinero real: próximamente'),
      };
    };
    let defChanged = false;
    const previewOf = (id: MascotaId) => (x: number, y: number, size: number) => {
      const key = PET_ART[id].perfil;
      const img = this.textures.exists(key) ? this.add.image(x, y, key, trimFrame(this, key)) : this.add.image(x, y, PET_ART.perro.perfil, trimFrame(this, PET_ART.perro.perfil));
      return img.setFlipX(id === 'oddie').setScale((size * 0.9) / Math.max(img.width, img.height));
    };
    const DESC: Record<MascotaId, string> = {
      perro: 'Tu primera mascota: te acompaña en el menú, en PERSONALIZAR, en la presentación y en el partido.',
      flaca: 'Una gata que te acompaña en el menú, en PERSONALIZAR, en la presentación y en el partido.',
      gorda: 'Una gata tricolor que te acompaña en el menú, en PERSONALIZAR, en la presentación y en el partido.',
      oddie: 'Una perrita de pelo rizado que te acompaña en el menú, en PERSONALIZAR, en la presentación y en el partido.',
    };
    openPowerDialog(this, {
      title: 'MASCOTAS',
      color: 0xffc42e,
      bigTv: true,
      iconScale: 1.56, // (09-12-2026, usuario) mascotas 30 % más grandes en INFORMACIÓN (antes 1,2)
      pulse: 0.12,
      slots: [...MASCOTA_IDS.map((id): PowerSlot => ({
        id,
        name: MASCOTA_NAME[id], // (09-12-2026, usuario) el perro se llama James; la gata, Flaca
        desc: `${DESC[id]} Su DEFENSIVO: ${defensivePowerDef(defOf(id)).name} (desliza para verlo).`,
        // (16-12-2026, usuario) las MASCOTAS se compran aparte de su DEFENSIVO (JAMES es de regalo): sin tenerla, COMPRAR aquí mismo
        owned: petOwned(getPlayer(), id),
        showLocked: true,
        rarity: MASCOTA_RARITY[id],
        buy: petBuy(id),
        equipped: getPlayer().equipped.mascota === id,
        preview: previewOf(id),
        thumb: previewOf(id),
        onEquip: () => {
          // cambiar de mascota: el DEFENSIVO de la otra (si estaba asignado) vuelve al DASH
          const prev = getPlayer().equipped.defensive;
          commit((state) => equipMascota(state, id));
          if (prev && petOfDefensive(prev) && petOfDefensive(prev) !== id) {
            commit((state) => equipDefensive(state, 'dash'));
            defChanged = true;
          }
        },
        // (09-12-2026, usuario) QUITAR: sin mascota (menú, PERSONALIZAR, VS y partido); su DEFENSIVO, si estaba asignado, vuelve al DASH
        onUnequip: () => {
          defChanged = getPlayer().equipped.defensive === defOf(id);
          commit((state) => unequipMascota(state));
        },
      })), {
        id: 'conejo-preview',
        name: 'NEJO',
        desc: 'Nueva mascota.',
        lockedNote: 'Próximamente.',
        owned: false,
        equipped: false,
        showLocked: true,
        noDemo: true,
        preview: (x, y, size) => {
          // (usuario) el dibujo mira al otro lado que las demás mascotas: se espeja
          const img = this.add.image(x, y, 'mascota-conejo-bloqueado').setFlipX(true);
          return img.setScale((size * 0.9) / Math.max(img.width, img.height));
        },
      }, {
        id: 'morita-preview',
        name: 'MORITA',
        desc: 'Nueva mascota.',
        lockedNote: 'Próximamente.',
        owned: false,
        equipped: false,
        showLocked: true,
        noDemo: true,
        preview: (x, y, size) => {
          const img = this.add.image(x, y, 'mascota-morita-bloqueada');
          return img.setScale((size * 0.9) / Math.max(img.width, img.height));
        },
      }, {
        id: 'pasita-preview',
        name: 'PASITA',
        desc: 'Una perrita pequeña de pelo dorado.',
        lockedNote: 'Próximamente.',
        owned: false,
        equipped: false,
        showLocked: true,
        noDemo: true,
        preview: (x, y, size) => {
          const img = this.add.image(x, y, 'mascota-pasita-bloqueada');
          return img.setScale((size * 0.9) / Math.max(img.width, img.height));
        },
      }, {
        id: 'hamster-preview',
        name: 'HAMSTER',
        desc: 'Un hámster dorado de mejillas suaves.',
        lockedNote: 'Próximamente.',
        owned: false,
        equipped: false,
        showLocked: true,
        noDemo: true,
        preview: (x, y, size) => {
          const img = this.add.image(x, y, 'mascota-hamster-bloqueado');
          return img.setScale((size * 0.9) / Math.max(img.width, img.height));
        },
      }, {
        id: 'tuga-preview',
        name: 'TUGA',
        desc: 'Tortuga de tierra de mirada seria.',
        lockedNote: 'Próximamente.',
        owned: false,
        equipped: false,
        showLocked: true,
        rarity: 'legendaria',
        noDemo: true,
        preview: (x, y, size) => {
          const img = this.add.image(x, y, 'mascota-tuga-bloqueada');
          return img.setScale((size * 0.9) / Math.max(img.width, img.height));
        },
      }],
      // (usuario) deslizando, EN ACCIÓN: tu personaje en la cancha con la mascota al lado, que hace su DEFENSIVO al llegar la pelota; abajo, COMPRAR
      // (dinero virtual o real) o, si ya la tienes, ASIGNAR / QUITAR el DEFENSIVO
      // la demostración sale cuando la mascota (carrera, reposo y DEFENSIVO) ya está cargada: sin aparecer de golpe
      demoReady: () => MASCOTA_IDS.every((p) => this.textures.exists(PET_ART[p].corriendo) && this.textures.exists(PET_ART[p].quieto) && petDefReady(this, p)),
      demo: {
        create: (parent, outer, inner, id) => {
          if (isMascotaId(id)) cur = id;
          const d = createPetDemo(this, parent, outer, inner, getProfile().skin, defOf(cur), { title: defensivePowerDef(defOf(cur)).name, sub: 'DEFENSIVO ÉPICO', color: RARITY_STYLE.epica.main, light: RARITY_STYLE.epica.light });
          return { ...d, setPower: (sid) => { if (isMascotaId(sid)) { cur = sid; d.setPower(defOf(sid)); } } };
        },
      },
      demoBuy: petItem && {
        price: priceFor(petItem, getPlayer().level, getPlayer().owned),
        clp: petItem.clp,
        onCash: () => {
          const it = itemOf(cur);
          if (!it) return false;
          if (!petOwned(getPlayer(), cur)) {
            slideAlert(this, 'Primero compra la mascota');
            return false;
          }
          const res = playOp('mascota.comprar', [cur]); // (cambio 832) lo cobra el servidor
          if (!res.ok) {
            slideAlert(this, res.error === 'not_enough_cash' ? 'No tienes dinero suficiente' : 'No se pudo comprar');
            return false;
          }
          sfx(this, 'equipar');
          return true;
        },
        onReal: () => slideAlert(this, 'Pago con dinero real: próximamente'),
        owned: () => defensiveOwned(getPlayer().owned, defOf(cur)),
        assigned: () => getPlayer().equipped.mascota === cur && getPlayer().equipped.defensive === defOf(cur),
        // asignar pone también la mascota (su DEFENSIVO solo funciona con ella)
        onAssign: () => {
          if (!petOwned(getPlayer(), cur)) return void slideAlert(this, 'Primero compra la mascota');
          commit((s) => equipMascota(s, cur));
          commit((s) => equipDefensive(s, defOf(cur)));
          defChanged = true;
        },
        onUnassign: () => {
          commit((s) => equipDefensive(s, 'dash'));
          defChanged = true;
        },
        assignLabel: 'ASIGNAR DEFENSIVO',
        unassignLabel: 'QUITAR DEFENSIVO',
      },
      // al cerrar con un cambio, la pantalla se rehace al instante: la card del DEFENSIVO muestra lo asignado (y brilla)
      onClose: ({ changed }) => { if (changed) this.restartEquipped(defChanged ? 'defensive' : 'mascota'); },
    });
  }

  /** Tarjeta de la pasiva del personaje. Toda la tarjeta abre Maestría. */
  private masteryBar(W: number, y: number, h: number, skin: string) {
    const def = passiveOf(skin);
    if (!def) return;
    const pr = masteryProgress(getProfile().masteryPoints);
    const x = 30;
    const w = W - 60;
    const right = x + w;
    const centerY = y + h / 2;
    const accent = def.id === 'agility' ? 0x42e4ff : def.color;
    this.cardRects.passive = { x, y, w, h };
    const g = this.add.graphics();
    g.fillStyle(0x040c24, 0.88).fillRoundedRect(x + 2, y + 5, w, h, 20);
    g.lineStyle(7, accent, 0.18).strokeRoundedRect(x, y, w, h, 20);
    g.fillStyle(0x07152f, 0.98).fillRoundedRect(x, y, w, h, 20);
    g.lineStyle(2.5, accent, 0.94).strokeRoundedRect(x, y, w, h, 20);
    g.lineStyle(2, 0x314a79, 0.9).lineBetween(x + 73, y + 17, x + 73, y + h - 17);
    g.lineBetween(right - 70, y + 17, right - 70, y + h - 17);

    const icon = this.add.graphics({ x: x + 36, y: centerY });
    drawPassiveIcon(icon, def.id, 21, accent);
    const captionX = x + 89;
    const statsX = right - 70 - Math.min(211, w * 0.4);
    const addLabel = (tx: number, ty: number, value: string, size: number, color: string, origin = 0) =>
      this.add.text(tx, ty, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(origin, 0.5);
    const name = addLabel(captionX, y + 28, `${def.name} · ${skinName(skin).toUpperCase()}`, 22, '#e6f2ff').setLetterSpacing(0.6);
    const description = addLabel(captionX, y + 56, PASSIVE_LABEL[def.id], 18, '#b9d4f4');
    for (const label of [name, description]) {
      refitWhenFontsReady(label, () => label.setScale(Math.min(1, (statsX - captionX - 14) / label.width)));
    }

    const statColor = Phaser.Display.Color.IntegerToColor(accent).rgba;
    g.fillStyle(accent, 0.12).fillRoundedRect(statsX, y + 16, 77, 26, 8);
    g.lineStyle(1.8, accent, 0.85).strokeRoundedRect(statsX, y + 16, 77, 26, 8);
    addLabel(statsX + 38.5, y + 29, `NV. ${pr.level}`, 18, statColor, 0.5);
    addLabel(statsX + 90, y + 28, `+${pr.level}%`, 30, '#f3f8ff');
    addLabel(right - 86, y + 59, pr.max ? 'MÁX.' : `${pr.into}/${pr.need}`, 17, '#d7e7fb', 1);

    const bar = this.add.graphics();
    const segments = pr.max ? 8 : Math.min(8, pr.need);
    const gap = 4;
    const barWidth = right - 143 - statsX;
    const segmentW = (barWidth - gap * (segments - 1)) / segments;
    const paint = (frac: number) => {
      bar.clear();
      for (let i = 0; i < segments; i++) {
        const sx = statsX + i * (segmentW + gap);
        const fill = segmentW * Phaser.Math.Clamp(frac * segments - i, 0, 1);
        bar.fillStyle(accent, 0.22).fillRoundedRect(sx, y + 55, segmentW, 8, 4);
        if (fill > 0) bar.fillStyle(accent, 1).fillRoundedRect(sx, y + 55, fill, 8, Math.min(4, fill / 2));
      }
    };
    paint(0);
    if (pr.frac > 0) {
      const grow = { value: 0 };
      this.tweens.add({ targets: grow, value: pr.frac, delay: 120, duration: 620, ease: 'Cubic.easeOut', onUpdate: () => paint(grow.value) });
    }

    const arrowX = right - 35;
    g.fillStyle(0x0b1c3d, 1).fillRoundedRect(arrowX - 20, centerY - 21, 40, 42, 10);
    g.lineStyle(2, 0x4566a0, 1).strokeRoundedRect(arrowX - 20, centerY - 21, 40, 42, 10);
    g.lineStyle(4, 0xf2f7ff, 1).beginPath().moveTo(arrowX - 4, centerY - 8)
      .lineTo(arrowX + 4, centerY).lineTo(arrowX - 4, centerY + 8).strokePath();
    const hit = this.add.zone(x + w / 2, centerY, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.scene.start(MasteryScene.KEY, { skin, points: getProfile().masteryPoints }));
  }

  /** Tarjeta pequeña (1/4 de ancho): solo su imagen, centrada y ajustada al cuadro. */
  private miniCard(col: { x: number; w: number }, y: number, h: number, color: number, key: string, onTap: () => void, size = 1, id?: string, dy = 0) {
    const { x, w } = col;
    if (id) this.cardRects[id] = { x, y, w, h };
    this.card(x, y, w, h, { line: color, glow: 0.2, r: 16 });
    if (this.textures.exists(key)) {
      // sin el margen transparente de cada archivo (traen márgenes distintos): así las 4 se ven del mismo tamaño
      const img = this.add.image(x + w / 2, y + h / 2 + dy, key, trimFrame(this, key));
      img.setScale(Math.min((w - 6) / img.width, (h - 6) / img.height) * size);
    }
    const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', onTap);
  }

  /** Velo de bloqueo genérico (candado + texto dorado); tocar avisa con `msg`. */
  private lockOverlay(x: number, y: number, w: number, h: number, label: string, msg: string) {
    const g = this.add.graphics().setDepth(5);
    g.fillStyle(0x02060f, 0.72).fillRoundedRect(x, y, w, h, 16);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const lk = this.add.graphics({ x: cx, y: cy - 12 }).setDepth(6);
    lk.lineStyle(4, 0xc8d2ea, 1).beginPath().arc(0, -6, 9, Math.PI, 0).strokePath();
    lk.lineBetween(-9, -6, -9, 1).lineBetween(9, -6, 9, 1);
    lk.fillStyle(0xc8d2ea, 1).fillRoundedRect(-13, 0, 26, 19, 5);
    const t = this.add.text(cx, cy + 26, label, { fontFamily: FONT, fontSize: '15px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5).setDepth(6);
    if (t.width > w - 10) t.setScale((w - 10) / t.width);
    const hit = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true }).setDepth(7);
    hit.on('pointerup', () => this.toast(msg));
    // (09-12-2026) sus piezas, para abrirlo con animación (MASCOTAS recién desbloqueadas: playPetsUnlock)
    return { objs: [g, lk, t, hit] as Phaser.GameObjects.GameObject[], lock: lk, hit };
  }

  /** EFECTO PELOTA: estela de tus golpes (estilos de la Tienda y del Pase). */
  private openStyleDialog() {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = (p.equipped.style ?? 'classic') as StyleId;
    const ids = Object.keys(STYLE_LOOK) as StyleId[];
    // televisión: la pelota cruza dejando el efecto en movimiento; hueco: miniatura estática (13 animaciones a la vez no hacen falta)
    const preview = (x: number, y: number, size: number, id: StyleId) => {
      const c = this.add.container(x, y);
      const pv = createTrailPreview(this, 0, 0, size * 2.4, styleLook(id), size / 130);
      c.add(pv.objects);
      c.once(Phaser.GameObjects.Events.DESTROY, () => pv.tween.remove());
      return c;
    };
    const thumb = (x: number, y: number, size: number, id: StyleId) => {
      const g = this.add.graphics({ x, y });
      drawTrailStatic(g, size * 0.3, styleLook(id));
      return g;
    };
    const slots: PowerSlot[] = ids.map((id) => ({
      id,
      demoName: STYLE_NAME[id] ?? id.toUpperCase(),
      name: STYLE_NAME[id] ?? id.toUpperCase(),
      desc: STYLE_LOOK[id].perk,
      owned: id === 'classic' || p.owned.includes(`style:${id}` as never),
      rarity: itemRarity(`style:${id}`), inShop: inShopNow(`style:${id}`),
      equipped: id === cur,
      preview: (x, y, size) => preview(x, y, size, id),
      thumb: (x, y, size) => thumb(x, y, size, id),
      onEquip: () => commit((st) => equipStyle(st, id)),
    }));
    // (22-11-2026, usuario) ordenados por rareza: normal (y los sin rareza) · especial · épica · legendaria; dentro de cada una, el orden de siempre
    const RANK: Record<string, number> = { default: 0, especial: 1, epica: 2, legendaria: 3, apocalipsis: 4 };
    slots.sort((a, b) => (RANK[a.rarity ?? 'default'] ?? 0) - (RANK[b.rarity ?? 'default'] ?? 0));
    openPowerDialog(this, {
      title: 'EFECTO PELOTA',
      color: styleLook(cur).color,
      slots,
      // televisión grande como el DEFENSIVO: información y, deslizando, tu personaje devolviendo la pelota de la máquina con ese efecto
      // (fx/powerDemo.ts, createStyleDemo; el mismo de VER en la Tienda). Más de 10 efectos: la lista se pagina deslizando
      bigTv: true,
      demo: { create: (parent, outer, inner, id) => createStyleDemo(this, parent, outer, inner, getProfile().skin, styleLook((id as StyleId | undefined) ?? cur), (i) => styleLook(i as StyleId)) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'style' }));
      },
      onClose: ({ changed }) => {
        if (changed) this.restartEquipped('style'); // al instante: la pantalla ya muestra lo que se equipó
      },
    });
  }

  /** ESTILOS DE COLOR: televisión con el personaje pintado; los que faltan se ganan en el PASE DE BATALLA. */
  private openColorDialog(skin: SkinId) {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = charColorFor(p.owned, p.equipped.color, skin); // (19-11-2026) colores por personaje
    const portrait = (x: number, y: number, size: number, id: CharColorId) => {
      const img = addPortrait(this, skin, x, y + size * 0.5, size * 1.05);
      if (!img) return this.add.circle(x, y, size / 2, charColorInfo(id).color, 1);
      applyCharColor(img, id, skin);
      return img;
    };
    const slots: PowerSlot[] = CHAR_COLOR_LIST.map((d) => ({
      id: d.id,
      ...byDefault(d.id === 'classic', d.name, d.desc),
      // sin rareza (se ganan en el PASE): el clásico es "INCLUIDO" y los demás "DEL PASE"
      badge: d.id === 'classic' ? undefined : 'DEL PASE',
      owned: charColorOwned(p.owned, d.id, skin),
      equipped: d.id === cur,
      // tu personaje pintado con ese color, grande a la izquierda; en la lista, su miniatura
      preview: (x, y, size) => portrait(x, y, size * 1.15, d.id),
      thumb: (x, y, size) => portrait(x, y, size, d.id),
      onEquip: () => setCharColor(d.id),
    }));
    openPowerDialog(this, {
      title: 'COLOR DEL PERSONAJE',
      color: 0xff8fc4,
      // televisión grande como los demás selectores (información en dos columnas, botones planos, lista paginada), pero SIN "En acción": el color se
      // ve en el propio personaje
      bigTv: true,
      iconScale: 1.55, // (21-11-2026) el personaje del mismo tamaño que en CAMBIAR PERSONAJE
      pulse: 0.3,
      slots,
      shopLabel: 'IR AL PASE',
      lockedNote: 'Se gana en el PASE DE TEMPORADA.',
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('BattlePass'));
      },
      onClose: ({ changed }) => {
        if (changed) this.restartEquipped('color'); // al instante: la pantalla ya muestra lo que se equipó
      },
    });
  }

  /** Accesos del personaje a la derecha de la vitrina. */
  private showcaseActions(right: number, cy0: number, skin: SkinId, left?: { x: number; top: number }) {
    const w = SHOWCASE_CARD.w;
    const h = SHOWCASE_CARD.h;
    const x = left ? left.x : right - w;
    const ix = x + 28;
    // (09-12-2026, usuario) CAMBIAR PERSONAJE y REACCIONES INTERCAMBIADOS: CAMBIAR PERSONAJE va donde estaba REACCIONES (junto a la placa del nombre)
    // y REACCIONES donde estaba CAMBIAR PERSONAJE. A la izquierda (con mascota): CAMBIAR PERSONAJE sobre la placa y REACCIONES encima
    const cy = left ? left.top - 12 - h / 2 : cy0 - h - 12;
    const emoteY = left ? cy - h - 12 : cy0;
    const addAction = (y: number, label: string, onTap: () => void, primary = false) => {
      const top = y - h / 2;
      // (09-12-2026, usuario) con la FORMA de la placa del nombre (lados inclinados)
      const shape = roundedPoly([[x + 10, top], [x + w, top], [x + w - 10, top + h], [x, top + h]], 12);
      const g = this.add.graphics().setDepth(1);
      g.fillStyle(NAVY, 0.92).fillPoints(shape, true);
      if (primary) g.fillStyle(0x367be8, 0.47).fillPoints(shape, true);
      g.lineStyle(3, primary ? 0x8ce4ff : NEON, 1).strokePoints(shape, true, true);
      const text = this.add.text(x + 56, y, label, {
        fontFamily: FONT, fontSize: '16px', color: '#ffffff',
      }).setOrigin(0, 0.5).setLetterSpacing(0.6).setDepth(2);
      refitWhenFontsReady(text, () => text.setScale(Math.min(1, (w - 68) / text.width)));
      this.add.zone(x + w / 2, y, w, h).setDepth(3).setInteractive({ useHandCursor: true }).on('pointerup', onTap);
    };
    addAction(emoteY, 'REACCIONES', () => this.scene.start(EmoteLoadoutScene.KEY, { skin }));
    addAction(cy, 'CAMBIAR\nPERSONAJE', () => this.openCharacterDialog(skin)); // (14-12-2026, usuario) igual que REACCIONES (sin el relleno ni el borde claros)

    const emotes = BUTTON_ART.emotes.key;
    if (this.textures.exists(emotes)) {
      const icon = this.add.image(ix, emoteY, emotes, trimFrame(this, emotes)).setDepth(2);
      icon.setScale(34 / Math.max(icon.width, icon.height));
    }

    const arrows = this.add.graphics({ x: ix, y: cy }).setDepth(2);
    arrows.fillStyle(0x0c2659, 0.95).fillCircle(0, 0, 18);
    arrows.lineStyle(2, 0x8ce4ff, 0.85).strokeCircle(0, 0, 18);
    arrows.lineStyle(3, 0xe5faff, 1).lineBetween(-9, -5, 8, -5).lineBetween(8, -5, 3, -10).lineBetween(8, -5, 3, 0);
    arrows.lineBetween(9, 6, -8, 6).lineBetween(-8, 6, -3, 11).lineBetween(-8, 6, -3, 1);
  }

  /**
   * CAMBIAR PERSONAJE: el mismo diálogo de los selectores de poderes (televisión grande con dos columnas, lista de huecos y borde con destellos como el de
   * la ULTI) con los personajes jugables y los nuevos bloqueados. Al equipar, se
   * guarda la skin en el perfil (menú, VS y partido) y la pantalla se reinicia con el personaje nuevo.
   */
  private openCharacterDialog(skin: SkinId) {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    // Los retratos de los personajes bloqueados se piden al abrir el diálogo.
    const need = ['jun', 'net', 'rin', 'zac', 'flo', GUS.id].map((id) => rosterPortrait(id)).filter((p): p is NonNullable<typeof p> => !!p && !this.textures.exists(p.key));
    if (need.length) {
      // (18-12-2026) con prioridad y tope (antes esperaba el fin de TODA la carga en segundo plano)
      this.openWhenLoaded(() => this.openCharacterDialogNow(skin), {
        ready: () => need.every((p) => this.textures.exists(p.key)),
        queue: () => need.forEach((p) => !this.textures.exists(p.key) && this.load.image(p.key, p.file)),
      });
      return;
    }
    this.openCharacterDialogNow(skin);
  }

  private openCharacterDialogNow(skin: SkinId) {
    const owned = getPlayer().owned;
    // retrato centrado en (x, y) con `size` px de alto (NXO y MAI de portrait.ts; JUN, NET, MAT, ISA y RIN de passPortrait.ts); sin imagen, un disco
    const portrait = (id: string, x: number, y: number, size: number) => {
      if (id === 'nxo' || id === 'mai') {
        const img = addPortrait(this, id as SkinId, x, y + size * 0.5, size * 1.05);
        if (img) return img;
      }
      const p = rosterPortrait(id);
      if (!p || !this.textures.exists(p.key)) return this.add.circle(x, y, size / 2, 0x24365f, 1);
      const { x0, y0, x1, y1 } = p.box;
      return this.add.image(x, y + size * 0.5, p.key).setOrigin((x0 + x1) / 2 / p.w, y1 / p.h).setScale((size * 1.05) / (y1 - y0));
    };
    const passHero = passHeroSkin();
    const ROSTER: { id: string; name: string; playable: boolean }[] = [
      // Cinco columnas: hombres en la primera fila, mujeres en la segunda.
      { id: 'nxo', name: 'Nxo', playable: true },
      { id: 'jun', name: 'Jun', playable: true },
      { id: 'mat', name: 'Mat', playable: true },
      { id: 'zac', name: 'Zac', playable: true },
      { ...GUS, playable: true },
      { id: 'mai', name: 'Mai', playable: true },
      { id: 'net', name: 'Net', playable: true },
      { id: 'isa', name: 'Isa', playable: true },
      { id: 'rin', name: 'Rin', playable: true },
      { id: 'flo', name: 'Flo', playable: true },
    ];
    const slots: PowerSlot[] = ROSTER.map((c) => {
      const pas = passiveOf(c.id);
      const passiveDesc = pas ? `PASIVA · ${pas.name}\n${pas.short}` : undefined;
      return {
        id: c.id,
        name: c.name,
        desc: c.playable ? passiveDesc ?? 'Personaje jugable.' : ['Tenista veterano de estilo clásico.', passiveDesc].filter(Boolean).join('\n'),
        // (03-12-2026, usuario) GUS es el del Pase (antes Jun, que pasa a la Tienda)
        badge: c.id === passHero ? 'DEL PASE' : !c.playable ? 'PRÓXIMAMENTE' : undefined,
        showLocked: true,
        lockedNote: c.id === passHero ? 'Desbloquéalo en el nivel 30 del Pase de Temporada.' : c.id === 'zac' || c.id === 'jun' ? 'Consíguelo en la Tienda.' : c.id === 'isa' || c.id === 'net' || c.id === 'flo' || c.id === 'rin' ? 'Consíguela en la Tienda.' : undefined,
        owned: c.playable && owned.includes(`skin:${c.id}` as never),
        equipped: c.id === skin,
        preview: (x, y, size) => portrait(c.id, x, y, size * 1.15 * 1.2),
        thumb: (x, y, size) => portrait(c.id, x, y - size * 0.1, size * 0.9),
        onEquip: c.playable ? () => setSkin(c.id as SkinId) : undefined,
      };
    });
    openPowerDialog(this, {
      title: 'CAMBIAR PERSONAJE',
      color: NEON,
      slots,
      special: true,
      bigTv: true,
      iconScale: 1.55, // los personajes más grandes en la televisión
      pulse: 0.3, // y casi sin palpitar
      lockedNote: 'Aún no disponible.',
      onClose: ({ changed }) => {
        if (!changed) return;
        markSceneRestart(this);
        this.scene.restart({ characterChanged: true });
      },
    });
  }

  /**
   * Contador de RAYOS (zone.rays) con el borde derecho en `right`, como los contadores de monedas / dinero del menú: rayo
   * amarillo + cifra. Tocarlo explica de dónde salen y en qué se gastan. Devuelve su ancho.
   */
  private raysPill(right: number, cy: number) {
    const rays = getPlayer().zone.rays;
    const h = 44;
    const t = this.add.text(0, cy, rays.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(1, 0.5);
    const w = Math.max(96, t.width + 70);
    const x0 = right - w;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x0 + 3, cy - h / 2 + 4, w, h, h / 2);
    g.fillStyle(NAVY, 0.95).fillRoundedRect(x0, cy - h / 2, w, h, h / 2);
    g.lineStyle(2.5, 0x45d9ff, 1).strokeRoundedRect(x0, cy - h / 2, w, h, h / 2);
    // rayo (mismo dibujo que el premio de Rayos del Pase de Batalla)
    const ic = this.add.graphics({ x: x0 + 26, y: cy });
    const bolt = [{ x: 3, y: -15 }, { x: -8, y: 2 }, { x: -1, y: 2 }, { x: -4, y: 15 }, { x: 8, y: -3 }, { x: 1, y: -3 }];
    ic.fillStyle(0x0a1638, 1).fillPoints(bolt.map((p) => ({ x: p.x + 1.5, y: p.y + 1.5 })), true);
    ic.fillStyle(0xffe14a, 1).fillPoints(bolt, true);
    t.setX(right - 16).setDepth(1);
    // (25-11-2026, usuario) con Rayos para gastar, el contador también brilla y late (va con la tarjeta de la ZONA)
    if (rays > 0) {
      const glow = this.add.graphics();
      glow.lineStyle(8, 0xffd23f, 0.25).strokeRoundedRect(x0 - 3, cy - h / 2 - 3, w + 6, h + 6, h / 2 + 3);
      glow.lineStyle(2.5, 0xffe27a, 1).strokeRoundedRect(x0, cy - h / 2, w, h, h / 2);
      this.tweens.add({ targets: glow, alpha: { from: 0.3, to: 1 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: ic, scale: { from: 1, to: 1.2 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const hit = this.add.zone(x0 + w / 2, cy, w, h + 10).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.raysInfoDialog()); // (03-12-2026, usuario) diálogo: cómo conseguir Rayos
    return w;
  }

  /** Dos paneles debajo de las habilidades: INFERNO (poder elegido + selector) y ZONA (atributos). */
  private featureCards(W: number, top: number, h: number) {
    const left = gridCol(W, 0);
    const right = gridCol(W, 1);
    const w = left.w;
    this.infernoCard(left.x, top, w, h);
    const item = { x: right.x, title: 'ZONA', color: 0x45d9ff };
    {
      // tarjeta con degradado azul, sin borde ni brillo animado (la ULTI es la que lleva el borde con brillo)
      this.gradientCard(item.x, top, w, h, ['#2fc4f0', '#146fa8', '#082a55'], 16, 'zona');
      // icono de la ZONA: public/assets/icon-zona.webp (ajustado a ~52 px, como el de la ULTI); si no cargó, los anillos de siempre
      if (this.textures.exists('icon-zona')) {
        const icon = this.add.image(item.x + 34, top + 35, 'icon-zona');
        icon.setScale(Math.min(52 / icon.width, 52 / icon.height)); // mismo tamaño que el icono de la ULTI
      } else {
        const icon = this.add.graphics({ x: item.x + 34, y: top + 35 });
        icon.lineStyle(4, item.color, 0.5).strokeCircle(0, 0, 24);
        icon.lineStyle(4, item.color, 0.9).strokeCircle(0, 0, 16);
        icon.fillStyle(0xffffff, 1).fillCircle(0, 0, 7);
      }
      const tx = item.x + 66;
      const tw = w - 76;
      // solo el título: lo que es la Zona y cómo funcionan los Rayos va en el (i)
      // título y descriptor con los mismos tamaños y posiciones que la ULTI (20 px arriba, 14 px abajo)
      const title = this.add.text(tx, top + 18, item.title, { fontFamily: FONT, fontSize: '20px', color: '#ffe36b', stroke: '#061431', strokeThickness: 4 }).setOrigin(0, 0);
      title.setScale(Math.min(1, (tw - 44) / title.width));
      this.zoneTitleAt = { x: tx + title.displayWidth * 0.6, y: top + 18 + title.displayHeight * 0.6 }; // (cambio 984) la mano del nivel 8 apunta aquí
      // (21-11-2026, usuario) la ZONA es POR PERSONAJE: el descriptor dice de quién son los atributos que se ven (cambia al cambiar de personaje)
      const sub = this.add.text(tx, top + 43, `POR PERSONAJE · ${skinById(getProfile().skin as SkinId).name.toUpperCase()}`, { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0, 0).setLetterSpacing(1);
      sub.setScale(Math.min(1, (tw - 44) / sub.width));
      // (usuario 16-11-2026) tocar el icono o el texto abre los ESTILOS DE ZONA (como el DEFENSIVO); la zona de toque es solo la cabecera,
      // los + de los atributos de abajo siguen funcionando. Se crea antes del (i): el (i) queda encima
      this.cardRects.zone = { x: item.x, y: top, w, h };
      const zHit = this.add.zone(item.x + (w - 52) / 2, top + 35, w - 52, 66).setInteractive({ useHandCursor: true });
      zHit.on('pointerup', () => this.whenDemoFx(() => this.openZoneDialog()));
      this.infoButton(item.x + w - 26, top + 35, () => this.zoneInfoDialog());
      {
        const zone = getPlayer().zone;
        // la ZONA es POR PERSONAJE: aquí se ven y suben los atributos del personaje elegido (los Rayos son de la cuenta)
        const zoneSkin = getProfile().skin;
        const zoneLevels = zoneStatsOf(zone, zoneSkin);
        // (25-11-2026, usuario) sin el aviso "N RAYOS PARA USAR": con Rayos para gastar, la TARJETA ENTERA brilla y late (y el contador
        // de arriba a la derecha también); el espacio ganado es para los atributos, más grandes y legibles
        const canSpend = zone.rays > 0;
        if (canSpend) {
          const glow = this.add.graphics();
          for (let i = 4; i >= 1; i--) glow.lineStyle(i * 5, 0xffd23f, 0.09).strokeRoundedRect(item.x - 2, top - 2, w + 4, h + 4, 18);
          glow.lineStyle(3, 0xffe27a, 1).strokeRoundedRect(item.x, top, w, h, 16);
          this.tweens.add({ targets: glow, alpha: { from: 0.35, to: 1 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          // un destello que recorre la tarjeta de arriba abajo
          const shine = this.add.rectangle(item.x + w / 2, top + 72, w - 8, 26, 0xffffff, 0.1).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: shine, y: top + h - 16, alpha: { from: 0.16, to: 0 }, duration: 1400, repeat: -1, repeatDelay: 600, ease: 'Sine.easeIn' });
        }
        const labels: Record<ZoneStatKey, string> = { strength: 'FUERZA', speed: 'DERRIBAR', precision: 'PRECISIÓN', agility: 'AGILIDAD', resistance: 'RESISTENCIA' };
        // filas desde bajo la cabecera hasta el borde de abajo, repartidas en todo el alto
        const rowTop = top + 92;
        const step = (h - 92 - 24) / (ZONE_STAT_KEYS.length - 1);
        // (10-12-2026, usuario) DERRIBAR va ABAJO DE TODO (solo en la tarjeta: el orden de los datos, ZONE_STAT_KEYS, no cambia)
        const rowKeys = [...ZONE_STAT_KEYS.filter((k) => k !== 'speed'), 'speed' as const];
        rowKeys.forEach((key, index) => {
          const level = zoneLevels[key];
          const cy = rowTop + index * step;
          const max = zoneStatMax(key);
          // (09-12-2026, usuario) DERRIBAR (empuja al rival al recibir tus golpes en ZONA) se ve MÁS IMPORTANTE: nombre dorado, barra roja-dorada y tope de 10
          // (10-12-2026, usuario) sin estrella y con un fondo que SOBRESALE, pero sin brillo: franja sólida rojo-oscuro con borde dorado, quieta (antes latía)
          const knock = key === 'speed';
          if (knock) {
            const band = this.add.graphics();
            // última fila: la franja no pasa del borde de abajo de la tarjeta (centrada en la fila hasta donde quepa)
            const half = Math.min(step / 2 - 3, top + h - 8 - cy - 3);
            const bx0 = item.x + 6, by0 = cy - half, bw0 = w - 12, bh0 = half * 2;
            // (14-12-2026, usuario: "no me gusta el rojo ni el borde de DERRIBAR") otro diseño, del lenguaje de la tarjeta: una línea fina la separa de
            // los atributos, un fondo apenas más oscuro SIN borde y su barra en 10 SEGMENTOS (su tope es 10) del color de la tarjeta
            band.lineStyle(1.5, 0xffffff, 0.2).lineBetween(item.x + 14, by0 - 2, item.x + w - 14, by0 - 2);
            band.fillStyle(0x061431, 0.42).fillRoundedRect(bx0, by0 + 2, bw0, bh0 - 2, 10);
          }
          // fila: nombre | barra | n/20 | botón +, con aire entre columnas
          const lab = this.add.text(item.x + 14, cy, labels[key], { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#061431', strokeThickness: 3 }).setOrigin(0, 0.5);
          if (lab.width > 92) lab.setScale(92 / lab.width);
          const bx = item.x + 112;
          const bw = Math.max(38, w - 112 - 88);
          const bar = this.add.graphics();
          if (knock) {
            // 10 segmentos: uno por nivel, los alcanzados en el color de la tarjeta con su brillo
            const gap = 3;
            const sw = (bw - gap * (max - 1)) / max;
            for (let i = 0; i < max; i++) {
              const sx = bx + i * (sw + gap);
              const on = i < level;
              bar.fillStyle(on ? item.color : 0x04132e, 1).fillRoundedRect(sx, cy - 8, sw, 16, 4);
              if (on) bar.fillStyle(0xffffff, 0.4).fillRoundedRect(sx + 2, cy - 5, Math.max(0, sw - 4), 4, 2);
              else bar.lineStyle(1.5, 0x3472a2, 0.9).strokeRoundedRect(sx, cy - 8, sw, 16, 4);
            }
          } else {
            bar.fillStyle(0x04132e, 1).fillRoundedRect(bx, cy - 8, bw, 16, 8);
            bar.lineStyle(1.5, 0x3472a2, 0.9).strokeRoundedRect(bx, cy - 8, bw, 16, 8);
          }
          if (level > 0 && !knock) {
            const fw = Math.max(16, (bw * level) / max);
            bar.fillStyle(item.color, 1).fillRoundedRect(bx, cy - 8, fw, 16, 8);
            bar.fillStyle(0xffffff, 0.45).fillRoundedRect(bx + 4, cy - 5, Math.max(0, fw - 8), 4, 2);
          }
          this.add.text(item.x + w - 46, cy, `${level}/${max}`, { fontFamily: FONT, fontSize: '13px', color: '#d8eeff' }).setOrigin(1, 0.5);
          const plusX = item.x + w - 24;
          const enabled = level < max && canSpend;
          const plus = this.add.graphics({ x: plusX, y: cy }).setAlpha(enabled ? 1 : 0.42);
          plus.fillStyle(enabled ? 0xffc42e : 0x54637d, 1).fillCircle(0, 0, 15);
          plus.lineStyle(3.5, enabled ? 0x3a2400 : 0xffffff, 0.95).lineBetween(-7, 0, 7, 0).lineBetween(0, -7, 0, 7);
          // con Rayos para gastar, los + laten (invitan a mejorar)
          if (enabled) this.tweens.add({ targets: plus, scale: { from: 1, to: 1.18 }, duration: 600, delay: index * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          const hit = this.add.zone(plusX, cy, 44, Math.max(32, step)).setInteractive({ useHandCursor: true });
          hit.on('pointerup', () => {
            const result = playOp('zona.mejorar', [key, zoneSkin]); // (cambio 836) el Rayo lo cobra el servidor
            if (!result.ok) return this.toast(result.error === 'not_enough_rays' ? 'Gana Rayos en las recompensas semanales de la Liga' : (knock ? 'DERRIBAR ya está al máximo (10)' : 'Este atributo ya llegó al 20%'));
            markSceneRestart(this);
    this.scene.restart();
          });
        });
      }
    }
  }

  /** Botón (i) redondo que abre una explicación. */
  private infoButton(x: number, y: number, onTap: () => void) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillCircle(1, 3, 15);
    g.fillStyle(0x10224d, 1).fillCircle(0, 0, 15);
    g.lineStyle(2, 0xffffff, 0.9).strokeCircle(0, 0, 15);
    c.add([g, this.add.text(0, 1, 'i', { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5)]);
    c.setSize(46, 46).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      this.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      onTap();
    });
    return c;
  }

  /** RAYOS (contador de arriba a la derecha): cómo se consiguen y para qué sirven. Textos cortos. */
  private raysInfoDialog() {
    const text = [
      'Los RAYOS mejoran tu ZONA.',
      '',
      `LIGA 1v1: gana ${RANKED.minWinsForReward} partidos en la semana y cobra 1 Rayo.`,
      '',
      `LIGA 2v2: gana ${LEAGUE_2V2.minWinsForReward} partidos en la semana y cobra ${LEAGUE_2V2.rays} Rayo.`,
      '',
      'PASE DE TEMPORADA: algunos niveles dan Rayos.',
      '',
      'Cada Rayo = +1 % a un atributo de la ZONA (botones +).',
    ].join('\n');
    this.infoDialog('RAYOS', '#ffe14a', 0xffc42e, text);
  }

  /** ZONA (i): qué es la Zona (estado de remontada), cuándo se activa y cómo se usan los Rayos. */
  private zoneInfoDialog() {
    // (10-12-2026, usuario: "mucha información y no hay diseño bonito") panel propio y VISUAL, con poco texto: cuándo se activa (3 fichas), lo que da
    // (4 cifras grandes), una línea por atributo y DERRIBAR en su tarjeta roja y dorada (como en la tarjeta de la ZONA). Valores reales:
    // logic/Zone.ts ZONE, domain/zoneProgress.ts y MatchScene (RESIST_STUN_MS, zonePush)
    const W = this.scale.width;
    const H = this.scale.height;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const close = () => objs.forEach((o) => o.destroy());
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.78).setOrigin(0).setDepth(8000).setInteractive();
    shade.on('pointerup', close);
    objs.push(shade);
    const pw = Math.min(600, W - 40);
    const ph = 900;
    const panel = this.add.container(W / 2, H / 2).setDepth(8001);
    objs.push(panel);
    panel.add(this.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive()); // tocar el panel no cierra
    const L = -pw / 2;
    const T = -ph / 2;
    const CYAN = 0x45d9ff;
    const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', ox = 0.5, stroke = 4) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#061431', strokeThickness: stroke }).setOrigin(ox, 0.5);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.45).fillRoundedRect(L + 4, T + 8, pw, ph, 26);
    // (10-12-2026, usuario: "el fondo se desarma") colores LISOS en capas: fillGradientStyle solo sirve con rectángulos y triángulos (con esquinas
    // redondeadas se dibujaba en pedazos)
    bg.fillStyle(0x0a1c42, 1).fillRoundedRect(L, T, pw, ph, 26);
    bg.fillStyle(0x10306a, 1).fillRoundedRect(L, T, pw, ph * 0.45, { tl: 26, tr: 26, bl: 0, br: 0 });
    bg.fillStyle(CYAN, 0.16).fillRoundedRect(L, T, pw, 120, { tl: 26, tr: 26, bl: 0, br: 0 });
    bg.lineStyle(3, CYAN, 1).strokeRoundedRect(L, T, pw, ph, 26);
    panel.add(bg);
    if (this.textures.exists('icon-zona')) {
      const icon = this.add.image(L + 58, T + 60, 'icon-zona');
      icon.setScale(64 / Math.max(icon.width, icon.height));
      panel.add(icon);
    }
    panel.add(txt(0, T + 46, 'ZONA', 40, '#75e7ff', 0.5, 6).setLetterSpacing(3));
    panel.add(txt(0, T + 88, 'Tu momento de REMONTADA', 20, '#dbe5ff', 0.5, 3));

    // --- cuándo: 3 fichas
    let y = T + 150;
    const chips = [`Vas perdiendo por ${ZONE.lead}\no vas 0-40`, `Dura ${ZONE.durationPoints}\npuntos`, '1 vez por\npartido'];
    const cw = (pw - 48 - 2 * 12) / 3;
    chips.forEach((c, i) => {
      const cx = L + 24 + i * (cw + 12);
      const g = this.add.graphics();
      g.fillStyle(0x0b2550, 1).fillRoundedRect(cx, y - 30, cw, 60, 14);
      g.lineStyle(2, 0x2f6fb0, 1).strokeRoundedRect(cx, y - 30, cw, 60, 14);
      panel.add(g);
      panel.add(this.add.text(cx + cw / 2, y, c, { fontFamily: FONT, fontSize: '16px', color: '#cfe6ff', align: 'center', lineSpacing: 2 }).setOrigin(0.5));
    });

    // --- lo que da: 4 cifras grandes
    y += 62;
    panel.add(txt(0, y, 'EN ZONA', 22, '#75e7ff', 0.5, 4).setLetterSpacing(2));
    y += 62;
    const pct = (k: number) => `+${Math.round((k - 1) * 100)}%`;
    const tiles: [string, string][] = [[pct(ZONE.speedMult), 'VELOCIDAD'], [pct(ZONE.shotMult), 'GOLPE'], [pct(ZONE.reachMult), 'ALCANCE'], ['1 s', 'ESPECIAL\nRIVAL']];
    const tw = (pw - 48 - 3 * 10) / 4;
    tiles.forEach(([big, small], i) => {
      const tx = L + 24 + i * (tw + 10);
      const g = this.add.graphics();
      g.fillStyle(0x0f3d78, 1).fillRoundedRect(tx, y - 44, tw, 88, 16);
      g.fillStyle(0xffffff, 0.08).fillRoundedRect(tx + 3, y - 41, tw - 6, 36, { tl: 13, tr: 13, bl: 0, br: 0 });
      g.lineStyle(2, CYAN, 0.8).strokeRoundedRect(tx, y - 44, tw, 88, 16);
      panel.add(g);
      panel.add(txt(tx + tw / 2, y - 14, big, 30, '#ffffff', 0.5, 5));
      panel.add(this.add.text(tx + tw / 2, y + 24, small, { fontFamily: FONT, fontSize: small.includes('\n') ? '12px' : '14px', color: '#9fdcff', align: 'center' }).setOrigin(0.5));
    });

    // --- atributos: una línea cada uno
    y += 78;
    panel.add(txt(0, y, `MEJORA CON RAYOS  ·  +${Math.round(ZONE_RAY_BONUS * 100)}% cada uno, hasta ${ZONE_STAT_MAX}%`, 18, '#ffe14a', 0.5, 4));
    y += 44;
    const attrs: [string, string, number][] = [
      ['FUERZA', 'Golpes aún más rápidos', 0xff5a4a],
      ['PRECISIÓN', 'Tus golpes se desvían menos', 0xa66bff],
      ['AGILIDAD', 'Más alcance de raqueta', 0x3fe0a8],
      ['RESISTENCIA', 'Los golpes rivales te llegan más lentos', 0x3d9bff],
    ];
    attrs.forEach(([name, desc, col]) => {
      const g = this.add.graphics();
      g.fillStyle(0x0b2550, 1).fillRoundedRect(L + 24, y - 22, pw - 48, 44, 12);
      g.fillStyle(col, 1).fillRoundedRect(L + 24, y - 22, 8, 44, { tl: 12, tr: 0, bl: 12, br: 0 });
      panel.add(g);
      panel.add(txt(L + 46, y, name, 17, '#ffffff', 0, 3));
      const d = this.add.text(L + 182, y, desc, { fontFamily: FONT, fontSize: '15px', color: '#cfe6ff' }).setOrigin(0, 0.5);
      if (d.width > pw - 48 - 170) d.setScale((pw - 48 - 170) / d.width);
      panel.add(d);
      y += 52;
    });

    // --- DERRIBAR: su tarjeta roja y dorada (sin brillo), con la escala 0 · 1 · 10
    y += 12;
    const kh = 128;
    const kg = this.add.graphics();
    kg.fillStyle(0x000000, 0.35).fillRoundedRect(L + 24, y + 3, pw - 48, kh, 16);
    kg.fillStyle(0x6a1f0c, 1).fillRoundedRect(L + 24, y, pw - 48, kh, 16);
    kg.fillStyle(0x8a2d10, 1).fillRoundedRect(L + 26, y + 2, pw - 52, 40, { tl: 14, tr: 14, bl: 0, br: 0 });
    kg.lineStyle(2.5, 0xffc42e, 1).strokeRoundedRect(L + 24, y, pw - 48, kh, 16);
    panel.add(kg);
    panel.add(txt(L + 44, y + 22, 'DERRIBAR', 22, '#ffd23f', 0, 4));
    panel.add(txt(L + pw - 44, y + 22, `hasta ${ZONE_KNOCK_MAX}`, 16, '#ffe27a', 1, 3));
    panel.add(this.add.text(L + 44, y + 56, 'Tu golpe en ZONA empuja al rival y lo frena un instante', { fontFamily: FONT, fontSize: '15px', color: '#ffe9d6' }).setOrigin(0, 0.5));
    // escala: barra con las marcas 0 (no empuja), 1 (suave) y el tope (1 s)
    const sx0 = L + 50;
    const sw = pw - 100;
    const sy = y + 90;
    const sg = this.add.graphics();
    sg.fillStyle(0x2a0a04, 1).fillRoundedRect(sx0, sy - 6, sw, 12, 6);
    sg.fillStyle(0xff6a2a, 1).fillRoundedRect(sx0, sy - 6, sw, 12, 6);
    sg.fillStyle(0xffc42e, 1).fillRoundedRect(sx0 + sw * 0.5, sy - 6, sw * 0.5, 12, { tl: 0, tr: 6, bl: 0, br: 6 }); // de naranja a dorado: más fuerte hacia el tope
    for (const k of [0, 1 / ZONE_KNOCK_MAX, 1]) sg.fillStyle(0xffffff, 1).fillCircle(sx0 + sw * k, sy, 5);
    panel.add(sg);
    panel.add(txt(sx0, sy + 20, '0: nada', 13, '#ffd9b8', 0, 2));
    panel.add(txt(sx0 + sw * (1 / ZONE_KNOCK_MAX) + 26, sy + 20, '1: suave', 13, '#ffd9b8', 0, 2));
    panel.add(txt(sx0 + sw, sy + 20, `${ZONE_KNOCK_MAX}: máximo (1 s)`, 13, '#ffd9b8', 1, 2));

    // --- Rayos (una línea) y botón
    y += kh + 34;
    panel.add(this.add.text(0, y, 'Rayos: Liga 1v1, Liga 2v2 y Pase. Se usan en el personaje elegido.', { fontFamily: FONT, fontSize: '14px', color: '#9fb6dd', align: 'center', wordWrap: { width: pw - 60 } }).setOrigin(0.5));
    panel.add(arcadeButton(this, 0, ph / 2 - 56, Math.min(300, pw - 80), 70, 'ENTENDIDO', close, { palette: 'yellow' }));
    const fit = Math.min(1, (H - 30) / (ph + 8), (W - 20) / (pw + 8));
    panel.setScale(0.85 * fit).setAlpha(0);
    this.tweens.add({ targets: panel, scale: fit, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }

  /** ULTI (i): cuándo se carga, cómo se activa y qué hace (valores de logic/InfernoDrive.ts). */
  private ultiInfoDialog() {
    const text = [
      'La ULTI es tu golpe definitivo: una bola de poder que aturde al rival y le quita la raqueta.',
      '',
      `CUÁNDO SE ACTIVA: se carga al ganar ${INFERNO.pointsToCharge} puntos. Las derrotas no suman, la carga se conserva entre puntos y empieza en 0 en cada partido.`,
      '',
      'CÓMO SE USA: con la carga completa, el botón ESPECIAL se vuelve morado y pasa a ser la ULTI. Púlsalo para armarla (no gasta la carga) y se dispara sola cuando llega una pelota que puedas alcanzar con el desplazamiento especial. Una vez por punto.',
      '',
      'QUÉ HACE: una breve cinemática, te lanzas hasta la pelota y el golpe aturde al rival (aunque esté en ZONA). Su raqueta sale volando y no puede golpear ni usar habilidades hasta recogerla.',
      '',
      'Si además le llega tu ESPECIAL sin raqueta, sale volando a las estrellas: punto seguro.',
      '',
      'Cada poder de la ULTI cambia el elemento de la bola y sus efectos, pero el golpe es el mismo.',
    ].join('\n');
    this.infoDialog('ULTI', '#d9bfff', 0x9a45ff, text);
  }

  /** Diálogo de información con el estilo de la ZONA: título, texto y ENTENDIDO; se cierra también tocando fuera. */
  /** `align` (10-12-2026): 'left' para textos con secciones y listas (ZONA); el resto, centrados como siempre */
  private infoDialog(title: string, titleCss: string, borderColor: number, text: string, align: 'center' | 'left' = 'center') {
    const W = this.scale.width;
    const H = this.scale.height;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const close = () => objs.forEach((o) => o.destroy());
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setDepth(8000).setInteractive();
    shade.on('pointerup', close);
    objs.push(shade);
    const pw = Math.min(600, W - 60);
    const body = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '19px', color: '#dbe5ff', align, lineSpacing: 4, wordWrap: { width: pw - 60 } }).setOrigin(0.5, 0);
    const ph = 100 + body.height + 120;
    const panel = this.add.container(W / 2, H / 2).setDepth(8001);
    objs.push(panel);
    panel.add(this.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive()); // tocar el panel no cierra
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-pw / 2 + 4, -ph / 2 + 8, pw, ph, 24);
    g.fillStyle(0x0b1a3d, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
    g.lineStyle(3, borderColor, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
    panel.add(g);
    panel.add(this.add.text(0, -ph / 2 + 48, title, { fontFamily: FONT, fontSize: '34px', color: titleCss, stroke: '#061431', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2));
    body.setPosition(0, -ph / 2 + 90);
    panel.add(body);
    panel.add(arcadeButton(this, 0, ph / 2 - 58, Math.min(300, pw - 80), 74, 'ENTENDIDO', close, { palette: 'yellow' }));
    // (10-12-2026) un texto largo (ZONA) en una pantalla baja: el panel se achica hasta caber, con margen arriba y abajo
    const fit = Math.min(1, (H - 40) / (ph + 8));
    panel.setScale(0.85 * fit).setAlpha(0);
    this.tweens.add({ targets: panel, scale: fit, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }
  /**
   * ULTI: tarjeta especial con el poder EQUIPADO (bola animada en grande, con rayos de luz girando detrás, resplandor y
   * destellos), su nombre y descripción. Tocarla abre el diálogo de PODERES (openUltiDialog): ahí caben todas las ULTIs
   * (domain/infernoPowers.ts), también las que vengan después.
   */
  private infernoCard(x: number, top: number, w: number, h: number) {
    this.infernoBox?.destroy();
    this.cardRects.ulti = { x, y: top, w, h };
    const box = this.add.container(0, 0);
    this.infernoBox = box;
    const power = getProfile().inferno;
    const def = infernoPowerDef(power);
    // degradado morado sin borde (como las tarjetas de PODERES ULTI de la Tienda); el borde brilla al final de la función
    // (17-11-2026, usuario) con una ULTI LEGENDARIA equipada la tarjeta es DORADA (degradado y brillo del borde dorados)
    const legend = isLegendaryInferno(power);
    box.add(legend ? this.gradientCard(x, top, w, h, ['#ffd86b', '#d99400', '#6b3d00'], 16, 'ulti-gold') : this.gradientCard(x, top, w, h, ['#8a4cf0', '#5a22b8', '#2a0c63'], 16, 'ulti'));

    // la bola equipada en grande, envuelta en un aura de energía: halo suave fijo + chispas de su color que brotan
    // del borde y suben desvaneciéndose (emisor de partículas: sin crear objetos por fotograma)
    const bx = x + w / 2;
    const by = top + 124;
    if (!this.textures.exists('ulti-aura-dot')) {
      const S = 32;
      const tex = this.textures.createCanvas('ulti-aura-dot', S, S);
      if (tex) {
        const ctx = tex.getContext();
        const grd = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
        grd.addColorStop(0, 'rgba(255,255,255,1)');
        grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, S, S);
        tex.refresh();
      }
    }
    const halo = this.add.graphics({ x: bx, y: by }).setBlendMode(Phaser.BlendModes.ADD);
    for (const [r, a] of [[64, 0.08], [52, 0.12], [42, 0.16]] as const) halo.fillStyle(def.color, a).fillCircle(0, 0, r);
    box.add(halo);
    const edge = new Phaser.Geom.Circle(0, 0, 40);
    const aura = this.add.particles(bx, by, 'ulti-aura-dot', {
      lifespan: { min: 600, max: 1100 },
      speed: { min: 14, max: 40 },
      speedY: { min: -60, max: -25 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: [def.color, def.color, 0xffffff],
      blendMode: Phaser.BlendModes.ADD,
      frequency: 45,
      emitZone: { type: 'edge', source: edge, quantity: 24 },
    });
    box.add(aura);
    box.add(this.ballIcon(power, bx, by, 92, true));
    const spark: [number, number, number][] = [[0.14, 0.32, 7], [0.86, 0.3, 6], [0.8, 0.62, 7], [0.18, 0.66, 5]];
    spark.forEach(([fx, fy, r], i) => {
      const st = this.add.star(x + w * fx, top + h * fy, 4, r * 0.35, r, 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
      box.add(st);
      this.tweens.add({ targets: st, alpha: { from: 0.1, to: 1 }, scale: { from: 0.5, to: 1.2 }, angle: 45, duration: 700 + i * 150, delay: i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    // cabecera: icono, ULTI y el nombre de la bola
    box.add(this.purpleRacketIcon(x + 34, top + 35, 52));
    const tx = x + 66;
    const tw = w - 76;
    const title = this.add.text(tx, top + 18, 'ULTI', { fontFamily: FONT, fontSize: '20px', color: def.css, stroke: '#061431', strokeThickness: 3 }).setOrigin(0, 0);
    title.setScale(Math.min(1, tw / title.width));
    const name = this.add.text(tx, top + 43, def.ball, { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0, 0).setLetterSpacing(1);
    name.setScale(Math.min(1, tw / name.width));
    const desc = this.add.text(x + w / 2, top + 184, def.desc, { fontFamily: FONT, fontSize: '13px', color: legend ? '#ffffff' : '#e2d4ff', align: 'center', wordWrap: { width: w - 24 }, ...(legend ? { stroke: '#4a2a00', strokeThickness: 3 } : {}) }).setOrigin(0.5, 0);
    const rule = this.add
      .text(x + w / 2, top + h - 34, `Se activa tras ${INFERNO.pointsToCharge} golpes ganadores`, { fontFamily: FONT, fontSize: '12px', color: '#ffe9a8' })
      .setOrigin(0.5, 1);
    if (rule.width > w - 16) rule.setScale((w - 16) / rule.width);
    const more = this.add.text(x + w - 14, top + h - 12, `${def.name} · PODERES ›`, { fontFamily: FONT, fontSize: '12px', color: legend ? '#fff1b8' : '#c9a4ff', ...(legend ? { stroke: '#4a2a00', strokeThickness: 3 } : {}) }).setOrigin(1, 1);
    if (more.width > w - 20) more.setScale((w - 20) / more.width);
    box.add([title, name, desc, rule, more]);

    // brillo que recorre el borde (dos destellos opuestos con estela), como el de la oferta del Pase en la Tienda
    box.add(this.borderShine(x, top, w, h, legend ? 0xfff1b8 : 0xffffff));

    const hit = this.add.zone(x + w / 2, top + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.whenDemoFx(() => this.openUltiDialog(), ['ulti']));
    box.add(hit);
    // (i): qué es la ULTI, cuándo se activa y qué hace (se crea después de la zona: queda encima y recibe el toque)
    this.infoButton(x + w - 26, top + 35, () => this.ultiInfoDialog());
  }

  /**
   * Tarjeta con degradado diagonal (arriba claro, abajo oscuro) y reflejo de vidrio arriba, SIN borde: sombra + imagen
   * pintada una vez en un canvas por tamaño y colores. Devuelve el contenedor con la sombra y la imagen.
   */
  private gradientCard(x: number, y: number, w: number, h: number, [c0, c1, c2]: [string, string, string], r: number, name: string) {
    const cw = Math.round(w);
    const key = `cust-grad-${name}-${cw}x${Math.round(h)}`;
    const c = this.add.container(0, 0);
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, w, h, r);
    c.add(shadow);
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, cw, Math.round(h));
      if (tex) {
        const ctx = tex.getContext();
        const hh = Math.round(h);
        const path = () => {
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.arcTo(cw, 0, cw, hh, r);
          ctx.arcTo(cw, hh, 0, hh, r);
          ctx.arcTo(0, hh, 0, 0, r);
          ctx.arcTo(0, 0, cw, 0, r);
          ctx.closePath();
        };
        path();
        const lin = ctx.createLinearGradient(0, 0, cw * 0.35, hh);
        lin.addColorStop(0, c0);
        lin.addColorStop(0.5, c1);
        lin.addColorStop(1, c2);
        ctx.fillStyle = lin;
        ctx.fill();
        ctx.save();
        path();
        ctx.clip();
        const gloss = ctx.createLinearGradient(0, 0, 0, hh * 0.45);
        gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(0, 0, cw, hh * 0.45);
        ctx.restore();
        tex.refresh();
      }
    }
    if (this.textures.exists(key)) c.add(this.add.image(x, y, key).setOrigin(0).setDisplaySize(w, h));
    else c.add(this.add.graphics().fillStyle(0x3a2a80, 1).fillRoundedRect(x, y, w, h, r));
    return c;
  }

  /** Dos destellos opuestos que dan la vuelta al borde de la tarjeta, con estela que se apaga (el de la oferta del Pase en la Tienda). */
  private borderShine(x: number, y: number, w: number, h: number, col = 0xffffff) {
    const edge = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const per = 2 * (w + h);
    /** punto del borde a la distancia d (desde la esquina superior izquierda, en sentido horario) */
    const at = (d: number) => {
      const t = ((d % per) + per) % per;
      if (t < w) return { px: x + t, py: y };
      if (t < w + h) return { px: x + w, py: y + (t - w) };
      if (t < 2 * w + h) return { px: x + w - (t - w - h), py: y + h };
      return { px: x, py: y + h - (t - 2 * w - h) };
    };
    const run = { d: 0 };
    const trail = 130;
    const tw = this.tweens.add({
      targets: run,
      d: per,
      duration: 2800,
      repeat: -1,
      onUpdate: () => {
        if (!edge.active) return tw.remove();
        edge.clear();
        for (const off of [0, per / 2]) {
          for (let k = 0; k < 10; k++) {
            const a = at(run.d + off - (k * trail) / 10);
            const b = at(run.d + off - ((k + 1) * trail) / 10);
            const f = 1 - k / 10;
            edge.lineStyle(5 * f + 2, col, 0.85 * f).lineBetween(a.px, a.py, b.px, b.py);
          }
          const head = at(run.d + off);
          edge.fillStyle(0xffffff, 1).fillCircle(head.px, head.py, 4);
        }
      },
    });
    edge.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
    return edge;
  }

  /** ULTI › PODERES: televisión con el poder elegido y todos los de la ULTI (los que no se tienen, con candado). */
  private openUltiDialog() {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = getProfile().inferno;
    // (27-11-2026, usuario) nivel 6 (tutorial): como el ESPECIAL del nivel 4: solo tu poder, ver la demostración y EQUIPAR
    const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'ulti';
    if (guided) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
    }
    const rarityOrder = ['default', 'especial', 'epica', 'legendaria', 'apocalipsis'];
    const orderedPowers = [...INFERNO_POWERS].sort((a, b) => rarityOrder.indexOf(itemRarity(`inferno:${a.id}`) ?? 'especial') - rarityOrder.indexOf(itemRarity(`inferno:${b.id}`) ?? 'especial'));
    const slots: PowerSlot[] = orderedPowers.filter((d) => !guided || d.id === cur).map((d) => ({
      id: d.id,
      demoName: d.name,
      ...byDefault(d.id === 'default', d.name, `${d.ball}. ${d.desc}`),
      owned: infernoOwned(p.owned, d.id, p.equipped.skin),
      rarity: itemRarity(`inferno:${d.id}`), inShop: inShopNow(`inferno:${d.id}`),
      equipped: !guided && d.id === cur,
      preview: (ix, iy, size) => this.ballIcon(d.id, ix, iy, size, true),
      thumb: (ix, iy, size) => this.ballIcon(d.id, ix, iy, size, false),
      onEquip: () => setInferno(d.id),
    }));
    openPowerDialog(this, {
      title: 'PODERES · ULTI',
      color: infernoPowerDef(cur).color,
      slots,
      special: true,
      // televisión grande; deslizando se ve la ULTI en acción contra la máquina de pelotas (fx/powerDemo.ts, modo special)
      bigTv: true,
      requireDemoBeforeEquip: guided,
      demo: { create: (parent, outer, inner, id) => createSpecialDemo(this, parent, outer, inner, getProfile().skin, 'inferno', id ?? cur) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'inferno' }));
      },
      onClose: ({ changed }) => {
        if (guided) {
          if (changed) {
            commit((s) => markTutorialSeen(s, GUIDE.ulti));
            commit((s) => markTutorialSeen(s, 'l06-ulti'));
            this.equipDefensiveGuide();
          } else this.focusDefensiveGuide(false);
          return;
        }
        if (changed) this.restartEquipped('ulti'); // al instante: la tarjeta ya muestra la ULTI equipada
      },
    });
  }

  /**
   * Icono del INFERNO en su tarjeta: el botón del SMASH (raqueta golpeando la pelota) en MORADO, el mismo que toma
   * el botón en el partido al cargar el INFERNO. `size` = diámetro del círculo visible.
   */
  private purpleRacketIcon(x: number, y: number, size: number) {
    const art = ABILITY_ART.smash!;
    const baked = bakeImage(this, art.key, 150);
    const key = baked ? hyperTexture(this, baked) : null;
    if (!baked) return this.add.circle(x, y, size / 2, 0x9a45ff, 1);
    const img = this.add.image(x, y, key ?? baked);
    if (!key) img.setTint(0xb46bff, 0xe0b0ff, 0x6a1fe0, 0x9a45ff); // sin filtros de canvas: tinte morado
    const { x0, y0, x1, y1 } = art.box;
    img.setOrigin((x0 + x1) / 2 / art.w, (y0 + y1) / 2 / art.h); // centro del círculo, no de la imagen
    img.setScale(size / (((y1 - y0) / art.h) * img.height));
    return img;
  }

  /** Bola de un poder: su hoja de sprites (animada si `animate`) o, si no cargó, un círculo de su color. */
  private ballIcon(power: InfernoPower, x: number, y: number, size: number, animate: boolean) {
    // con su rastro detrás si lo trae (tulipán); las alargadas caben a lo ancho del aro
    // (13-12-2026, usuario) APOCALIPSIS: su meteorito (roca y fuego), no la bola de fuego
    if (power === 'apocalipsis') {
      const m = addMeteorPreview(this, x, y + size * 0.06, size * 0.78, animate);
      if (m) return m;
    }
    return addBallPreview(this, x, y, power, size, size, animate, infernoPowerDef(power).color);
  }

  /**
   * Tarjeta de media pantalla de la cuadrícula: caja, icono a la izquierda y nombre + descripción a su derecha.
   * `rightPad` = espacio libre a la derecha del nombre (p. ej. la píldora de recarga). Devuelve el origen del texto.
   */
  private gridCard(x: number, y: number, w: number, h: number, color: number, name: string, desc: string, rightPad = 0) {
    this.card(x, y, w, h, { line: color, glow: 0.2, r: 18 });
    const tx = x + 92;
    const title = this.add.text(tx, 0, name.toUpperCase(), textStyle(22)).setOrigin(0, 0);
    const maxTitleW = w - 92 - 14 - rightPad;
    if (title.width > maxTitleW) title.setScale(maxTitleW / title.width); // nombres largos ("CARGANDO GOLPE") se encogen
    const d = this.add
      .text(tx, 0, desc, { fontFamily: FONT, fontSize: '13px', color: '#b9cbef', wordWrap: { width: w - 92 - 14 } })
      .setOrigin(0, 0)
      .setLineSpacing(-2);
    // título + descripción como un bloque centrado en vertical, a la altura del icono (que va al centro de la tarjeta);
    // sin salirse por arriba (píldora de recarga) ni por abajo ("PODERES ›" / "EFECTOS ›")
    const gap = 6;
    const blockH = title.displayHeight + gap + d.height;
    const top = Phaser.Math.Clamp(y + h / 2 - blockH / 2, y + 10, y + h - 22 - blockH);
    title.setY(top);
    d.setY(top + title.displayHeight + gap);
    return tx;
  }

  /** Tarjeta de habilidad equipada: icono, nombre, recarga y descripción. */
  private abilityCard(W: number, y: number, h: number, col: 0 | 1, a: AbilityDef) {
    const { x, w } = gridCol(W, col);
    this.cardRects[a.id === 'dash' ? 'defensive' : 'special'] = { x, y, w, h };
    // el PODER equipado de la habilidad (DEFENSIVO: dash / destello; ESPECIAL: fuego / hielo / viento / rayo): su
    // descripción, su icono y su nombre en la tarjeta, para ver lo que se equipó en el diálogo
    const eq = getPlayer().equipped;
    const defPower = a.id === 'dash' ? defensivePowerDef(defensivePowerOf(eq.defensive)) : null;
    const smashEl = a.id === 'smash' ? smashPowerOf(eq.smash) : 'fire';
    const power = defPower ?? (a.id === 'smash' ? smashPowerDef(smashEl) : null);
    // recarga como píldora (arriba a la derecha); el nombre se encoge para no tocarla
    const cd = `${a.cooldown}s`;
    // con el poder de siempre (dash / fuego) se deja la descripción de la habilidad (dice también la duración del aturdido)
    const isDefault = !power || power.id === 'dash' || power.id === 'default';
    this.gridCard(x, y, w, h, a.color, a.name, isDefault ? a.desc : power.desc, 78);
    // botón de la habilidad: imagen (assets/btn-<id>.webp) si existe; si no, el icono dibujado
    // el SMASH con el color de su poder; el DEFENSIVO con el icono de su poder (el DASH, la imagen de siempre)
    if (defPower && defPower.id !== 'dash') {
      // (usuario) DEFENSIVO de MASCOTA: el dibujo de la card MASCOTAS (las huellas); los demás, su disco con su icono
      const petArt = defPower.pet && this.textures.exists('personalizar-mascotas');
      if (petArt) {
        const img = this.add.image(x + 48, y + h / 2, 'personalizar-mascotas', trimFrame(this, 'personalizar-mascotas'));
        img.setScale(70 / Math.max(img.width, img.height));
      }
      const g = this.add.graphics({ x: x + 48, y: y + h / 2 });
      // (09-12-2026, usuario) el botón nuevo del poder (btn-def-<id>); sin imagen, el disco dibujado
      if (!petArt && !addDefButton(this, x + 48, y + h / 2, defPower.id, 32)) {
        drawDisc(g, 32, defPower.color, 0x1b3a6b);
        drawDefensiveIcon(g, defPower.id, 32);
      }
      if (defPower.pet) {
        // (usuario) DEFENSIVO de MASCOTA asignado: sello verde ✓ (seleccionado) en la esquina del icono
        g.fillStyle(0x06112b, 1).fillCircle(24, -24, 13).fillStyle(0x24c25a, 1).fillCircle(24, -24, 10.5);
        g.lineStyle(3.5, 0xffffff, 1).beginPath().moveTo(19, -24).lineTo(23, -20).lineTo(29.5, -28).strokePath();
      }
    } else this.abilityIcon(a, x + 48, y + h / 2, 64, smashEl);
    // tocar la tarjeta abre el diálogo con los poderes de la habilidad (televisión + 10 huecos)
    const open = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    // (15-12-2026, usuario) aviso rojo con pulso: algún DEFENSIVO tiene un nivel de EVOLUCIÓN por cobrar
    if (a.id === 'dash' && (isDevMode() || isUnlocked('defensiveEvolve', getPlayer().level)) && DEFENSIVE_POWERS.some((d) => !d.pet && defensiveOwned(getPlayer().owned, d.id) && defEvoHasPending(getPlayer(), d.id))) {
      addNotifDot(this, x + w - 10, y + 10, 12, 5);
    }
    open.on('pointerup', () => {
      // el DEFENSIVO (dash) tiene varios poderes: DASH y DESTELLO (domain/defensivePowers.ts)
      if (a.id === 'dash') return this.whenDemoFx(() => this.openDefensiveDialog(a));
      // el ESPECIAL (smash) también: los 6 poderes (FUEGO, HIELO, VIENTO, RAYO, SOMBRA y LUZ: domain/smashPowers.ts)
      if (a.id === 'smash') return this.whenDemoFx(() => this.openSmashDialog(a));
      openPowerDialog(this, {
        title: `PODERES · ${a.name.toUpperCase()}`,
        color: a.color,
        // hoy este poder tiene uno solo (el actual); los otros 9 huecos salen bloqueados
        slots: [{ name: a.name, desc: a.desc, owned: true, equipped: true, preview: (ix, iy, size) => this.abilityIcon(a, ix, iy, size) }],
      });
    });
    // el poder en uso delante (como "FUEGO · EFECTOS ›" en CARGANDO GOLPE)
    // (usuario) DEFENSIVO de MASCOTA: su nombre, la mascota y que está asignado (se cambia en MASCOTAS)
    const petLabel = defPower?.pet ? `${defPower.name} ✓ · MASCOTA ${defPower.pet.toUpperCase()} ›` : null;
    this.add.text(x + w - 14, y + h - 12, petLabel ?? (power ? `${power.name} · PODERES ›` : 'PODERES ›'), { fontFamily: FONT, fontSize: '12px', color: petLabel ? '#7dffa8' : '#8fb4ff' }).setOrigin(1, 1);
    const pill = this.add.text(x + w - 18, y + 16, cd, { fontFamily: FONT, fontSize: '14px', color: '#ffe9a8' }).setOrigin(1, 0);
    const pg = this.add.graphics();
    const px0 = pill.x - pill.width - 28;
    pg.fillStyle(0x0a1638, 1).fillRoundedRect(px0, y + 11, pill.width + 38, 26, 13);
    pg.lineStyle(2, 0xffc42e, 0.8).strokeRoundedRect(px0, y + 11, pill.width + 38, 26, 13);
    // reloj
    const cx = px0 + 14;
    pg.lineStyle(2, 0xffe9a8, 1).strokeCircle(cx, y + 24, 6);
    pg.lineBetween(cx, y + 24, cx, y + 20).lineBetween(cx, y + 24, cx + 3, y + 24);
    pill.setDepth(1);
  }

  /** ESPECIAL › PODERES: televisión con el poder del SMASH elegido y los disponibles (los 6 de domain/smashPowers.ts). Equipar refresca la pantalla. */
  private openSmashDialog(a: AbilityDef) {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = smashPowerOf(p.equipped.smash);
    // (25-11-2026, usuario) nivel 4 (tutorial): como el DEFENSIVO del nivel 2: solo tu poder, ver la demostración y EQUIPAR
    const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'special';
    if (guided) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
    }
    const slots: PowerSlot[] = SMASH_POWERS.filter((d) => !guided || d.id === cur).map((d) => ({
      id: d.id,
      demoName: d.name,
      ...byDefault(d.id === 'default', d.name, d.desc),
      owned: smashOwned(p.owned, d.id),
      rarity: itemRarity(`smash:${d.id}`), inShop: inShopNow(`smash:${d.id}`),
      equipped: !guided && d.id === cur,
      preview: (ix, iy, size) => this.abilityIcon(a, ix, iy, size, d.id),
      onEquip: () => setSmash(d.id),
    }));
    openPowerDialog(this, {
      title: `PODERES · ${a.name.toUpperCase()}`,
      color: a.color,
      slots,
      // televisión grande; deslizando se ve el ESPECIAL en acción contra la máquina de pelotas (fx/powerDemo.ts, modo special)
      bigTv: true,
      requireDemoBeforeEquip: guided,
      demo: { create: (parent, outer, inner, id) => createSpecialDemo(this, parent, outer, inner, getProfile().skin, 'smash', id ?? cur) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'smash' }));
      },
      onClose: ({ changed }) => {
        if (guided) {
          if (changed) {
            commit((s) => markTutorialSeen(s, GUIDE.special));
            commit((s) => markTutorialSeen(s, 'l04-especial'));
            this.equipDefensiveGuide();
          } else this.focusDefensiveGuide(false);
          return;
        }
        if (changed) this.restartEquipped('special'); // al instante: la pantalla ya muestra lo que se equipó
      },
    });
  }

  /**
   * ZONA › ESTILOS (16-11-2026): televisión con el estilo de Zona elegido y los disponibles (domain/zoneSkins.ts), como el DEFENSIVO.
   * Solo cómo se ve: los atributos (Rayos) siguen en la tarjeta. Todos los estilos se ven (los que no tienes, bloqueados).
   */
  private openZoneDialog() {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = zoneSkinOf(p).id;
    // (27-11-2026, usuario) nivel 8 (tutorial): como la ULTI del nivel 6: solo tu estilo, ver la demostración y EQUIPAR
    const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'zone';
    if (guided) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
    }
    // (03-12-2026, usuario: "no veo sombra") la SOMBRA ya se vende en la Tienda: se ve siempre (bloqueada si no es tuya)
    const ids = ZONE_SKIN_IDS.filter((id) => !guided || id === cur);
    const slots: PowerSlot[] = ids.map((id) => {
      const d = ZONE_SKINS[id];
      return {
        id,
        demoName: d.name.toUpperCase(),
        ...byDefault(id === 'electric', d.name.toUpperCase(), d.desc),
        owned: zoneSkinOwned(p, id),
        rarity: id === 'electric' ? undefined : itemRarity(`zone:${id}`), inShop: inShopNow(`zone:${id}`),
        equipped: !guided && id === cur,
        preview: (ix, iy, size) => this.zoneIcon(d, ix, iy, size),
        onEquip: () => {
          commit((st) => equipZoneSkin(st, id));
        },
      };
    });
    openPowerDialog(this, {
      title: 'ESTILOS · ZONA',
      color: ZONE_SKINS[cur].col,
      slots,
      // televisión grande; deslizando se ve tu personaje entrando en Zona con ese estilo (fx/zoneDemo.ts, el mismo de la Tienda)
      bigTv: true,
      requireDemoBeforeEquip: guided,
      // (27-11-2026, usuario) nivel 8: antes de deslizar, qué es la ZONA (reloj de 4 s para leer)
      ...(guided ? { guideIntro: 'Cuando vas perdiendo, aumentarás todas tus estadísticas para REMONTAR', guideIntroHi: 'REMONTAR' } : {}),
      demo: { create: (parent, outer, inner, id) => createZoneDemo(this, parent, outer, inner, getProfile().skin, ZONE_SKINS[(id as ZoneSkinId | undefined) ?? cur]) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'zone' }));
      },
      onClose: ({ changed }) => {
        if (guided) {
          if (changed) {
            commit((s) => markTutorialSeen(s, GUIDE.zone));
            commit((s) => markTutorialSeen(s, 'l15-zona'));
            this.equipDefensiveGuide();
          } else this.focusDefensiveGuide(false);
          return;
        }
        if (changed) this.restartEquipped('zone');
      },
    });
  }

  /** Icono de un estilo de Zona en el diálogo (lista y primera pantalla): la misma imagen de la tarjeta ZONA (icon-zona); si no cargó, el rostro. */
  private zoneIcon(def: ZoneSkinDef, x: number, y: number, size: number): Phaser.GameObjects.GameObject {
    if (this.textures.exists('icon-zona')) {
      const img = this.add.image(x, y, 'icon-zona');
      return img.setScale(Math.min(size / img.width, size / img.height));
    }
    const ic = this.add.graphics({ x, y });
    if (def.smoke) for (let k = 0; k < 7; k++) ic.fillStyle(k % 2 ? 0x1a0c2e : 0x0a0612, 0.7).fillCircle(Math.cos(k * 0.9) * 30, Math.sin(k * 1.3) * 22 + 6, 14 + (k % 3) * 3);
    if (!def.noAura) {
      ic.fillStyle(def.col, 0.18).fillCircle(0, 0, 48);
      ic.fillStyle(def.col, 0.3).fillCircle(0, 0, 38);
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k - 2.5) * 0.42;
        ic.lineStyle(4, k % 2 ? def.hot : def.col, 0.9).lineBetween(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * 46, Math.sin(a) * 46);
      }
    }
    ic.fillStyle(0x0a1638, 1).fillCircle(0, 4, 26);
    ic.fillStyle(0x16244a, 1).fillCircle(0, 4, 22);
    ic.lineStyle(9, def.col, 0.45).lineBetween(-8, 0, -46, -10);
    ic.lineStyle(3.5, def.hot, 1).lineBetween(-8, 0, -46, -10);
    ic.fillStyle(def.hot, 1).fillCircle(-8, 0, 4.5).fillCircle(8, 0, 4.5);
    ic.setScale(size / 100); // el dibujo mide ~100 px de ancho
    return ic;
  }

  /** DEFENSIVO › PODERES: televisión con el poder elegido y los disponibles (DASH, DESTELLO). */
  private openDefensiveDialog(a: AbilityDef) {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    const p = getPlayer();
    const cur = defensivePowerOf(p.equipped.defensive);
    const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'defensive';
    if (guided) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
    }
    // (usuario) los DEFENSIVOS de mascota (EMBESTIDA) no salen aquí: se compran y se asignan en MASCOTAS
    const slots: PowerSlot[] = DEFENSIVE_POWERS.filter((d) => !d.pet && (!guided || d.id === cur)).map((d) => ({
      id: d.id,
      demoName: d.name,
      ...byDefault(d.id === 'dash', d.name, d.desc),
      owned: defensiveOwned(p.owned, d.id),
      rarity: itemRarity(`defensive:${d.id}`), inShop: inShopNow(`defensive:${d.id}`),
      equipped: !guided && d.id === cur,
      preview:
        d.id === 'dash'
          ? (ix, iy, size) => this.abilityIcon(a, ix, iy, size)
          : (ix, iy, size) => {
              const img = addDefButton(this, ix, iy, d.id, size / 2); // (09-12-2026) el botón nuevo del poder
              if (img) return img;
              const g = this.add.graphics({ x: ix, y: iy });
              drawDisc(g, size / 2, d.color, 0x1b3a6b);
              drawDefensiveIcon(g, d.id, size / 2);
              return g;
            },
      onEquip: () => setDefensive(d.id),
    }));
    const evoLocked = !isDevMode() && !isUnlocked('defensiveEvolve', getPlayer().level);
    let evoTouched = false; // se abrió la EVOLUCIÓN: al cerrar, la tarjeta DEFENSIVO se rehace (aviso rojo al día)
    openPowerDialog(this, {
      title: `PODERES · ${a.name.toUpperCase()}`,
      color: a.color,
      slots,
      // (cambio 984, usuario) bloqueado hasta el nivel 20 (todo el tutorial)
      // (15-12-2026, usuario) EVOLUCIÓN del defensivo elegido: sus 5 niveles, COBRAR y ACTIVAR (ui/DefensiveEvoDialog.ts); el círculo rojo avisa si hay un nivel por cobrar
      onUpgrade: () => this.toast(`La EVOLUCIÓN se desbloquea en el nivel ${UNLOCK_LEVEL.defensiveEvolve}`), // solo se llama bloqueado (sin nivel)
      upgradeView: (host, slotId) => {
        const did = defensivePowerOf(slotId ?? cur);
        return openDefensiveEvoView(host, did, { name: defensivePowerDef(did).name, icon: (ix, iy, size) => slots.find((s) => s.id === did)?.preview?.(ix, iy, size * 0.92) ?? this.add.container(ix, iy), onChange: () => { evoTouched = true; } });
      },
      upgradeBadge: (slotId) => !evoLocked && defEvoHasPending(getPlayer(), defensivePowerOf(slotId ?? cur)),
      upgradeLocked: evoLocked ? unlockLabel('defensiveEvolve') : undefined,
      // televisión grande y sin marco; deslizando se ve al personaje usar el poder contra una máquina de pelotas (fx/powerDemo.ts)
      bigTv: true,
      requireDemoBeforeEquip: guided,
      demo: { create: (parent, outer, inner, id) => createDefensiveDemo(this, parent, outer, inner, getProfile().skin, (id as DefensivePower | undefined) ?? cur) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'defensive' }));
      },
      // (faltaba) al equipar otro poder, la pantalla se rehace al instante y la tarjeta DEFENSIVO lo muestra
      onClose: ({ changed }) => {
        if (guided) {
          if (changed) {
            commit((s) => markTutorialSeen(s, GUIDE.defensive));
            commit((s) => markTutorialSeen(s, 'l02-defensivo'));
          }
          if (changed) this.equipDefensiveGuide();
          else this.focusDefensiveGuide(false);
        } else if (changed) this.restartEquipped('defensive');
        else if (evoTouched) this.scene.restart();
      },
    });
  }

  /** Botón de la habilidad centrado en (x, y), de `size` px de diámetro: la imagen del botón (assets/btn-<id>.webp) o un disco dibujado. */
  private abilityIcon(a: AbilityDef, x: number, y: number, size: number, el: SmashPower = 'fire'): Phaser.GameObjects.GameObject {
    const art = ABILITY_ART[a.id];
    const baked = art ? bakeImage(this, art.key, 150) : null;
    if (art && baked) {
      // SMASH con otro poder (hielo): la misma imagen con el tono girado
      const img = this.add.image(x, y, el !== 'fire' && a.id === 'smash' ? elementTexture(this, baked, el) ?? baked : baked);
      const { x0, y0, x1, y1 } = art.box;
      img.setOrigin((x0 + x1) / 2 / art.w, (y0 + y1) / 2 / art.h); // centro del círculo, no de la imagen
      img.setScale(size / (((y1 - y0) / art.h) * img.height));
      return img;
    }
    const icon = this.add.graphics({ x, y });
    drawDisc(icon, size / 2, a.color, a.colorDark);
    drawAbilityIcon(icon, a.icon, size / 2);
    return icon;
  }

  /** CARGANDO GOLPE: televisión con el efecto de carga elegido y los disponibles (clásico, fuego, energía, tulipán y rayo). */
  private openChargeDialog(loaded = false) {
    if (this.guideDone) return; // (27-11-2026, usuario) tras equipar en la guía: solo VOLVER AL MENÚ
    // (17-12-2026, rendimiento) Las hojas de los aros pesan bastante y solo se usan en este diálogo.
    // No bloqueamos la entrada a PERSONALIZAR cargándolas todas en preload; se piden justo al abrirlo.
    const chargeIds: ChargeFxId[] = ['fire', 'energy', 'hielo', 'light', 'wild', 'glitch', 'tulip', 'shadow', 'luz', 'time', 'pulso', 'volcan', 'galaxia', 'arena'];
    if (!loaded && chargeIds.some((id) => !chargeFxReady(this, id))) {
      // (18-12-2026, usuario) mientras bajan, CARGANDO con prioridad (delante de lo del fondo). Antes esperaba el fin de TODA la carga y, si una
      // hoja fallaba, la volvía a pedir para siempre: ahora se abre igual (un aro que falte se ve con el clásico)
      this.openWhenLoaded(() => this.openChargeDialog(true), {
        ready: () => chargeIds.every((id) => chargeFxReady(this, id)),
        queue: () => queueChargeFxArt(this.load, chargeIds),
      });
      return;
    }
    const p = getPlayer();
    const skin = p.equipped.skin;
    const cur = chargeFxOf(p.equipped.charge, skin);
    // (03-12-2026, usuario) nivel 10 (tutorial): como la ZONA del nivel 8: solo tu efecto, ver la demostración y EQUIPAR
    const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'charge';
    if (guided) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
    }
    const slots: PowerSlot[] = CHARGE_FX.filter((d) => !guided || d.id === cur).map((d) => ({
      id: d.id,
      demoName: d.name,
      ...byDefault(d.id === 'classic', d.name, d.desc),
      owned: chargeFxOwned(p.owned, d.id, skin),
      rarity: itemRarity(`charge:${d.id}`), inShop: inShopNow(`charge:${d.id}`),
      equipped: !guided && d.id === cur,
      preview: (x, y, size) => this.chargePreview(d.id, x, y, size, true),
      thumb: (x, y, size) => this.chargePreview(d.id, x, y + 18, size * 1.1),
      onEquip: () => setCharge(d.id),
    }));
    openPowerDialog(this, {
      title: 'EFECTOS · CARGANDO GOLPE',
      color: PASSIVES.charge.color,
      slots,
      // televisión grande como el DEFENSIVO: información y, deslizando, tu personaje cargando el golpe con ese aro contra la máquina
      // (fx/powerDemo.ts, modo 'charge'; el mismo de VER en la Tienda)
      bigTv: true,
      requireDemoBeforeEquip: guided,
      // (03-12-2026, usuario) nivel 10: antes de deslizar, qué es (reloj para leer)
      ...(guided ? { guideIntro: 'Cambia el diseño de tu carga. Compra nuevos diseños en la TIENDA.', guideIntroHi: 'TIENDA' } : {}),
      demo: { create: (parent, outer, inner, id) => createSpecialDemo(this, parent, outer, inner, getProfile().skin, 'charge', id ?? cur) },
      onShop: () => {
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Shop', { scrollTo: 'charge' }));
      },
      onClose: ({ changed }) => {
        if (guided) {
          if (changed) {
            commit((s) => markTutorialSeen(s, GUIDE.charge));
            commit((s) => markTutorialSeen(s, 'l12-cargando'));
            this.equipDefensiveGuide();
          } else this.focusDefensiveGuide(false);
          return;
        }
        if (changed) this.restartEquipped('charge'); // al instante: la pantalla ya muestra lo que se equipó
      },
    });
  }

  private chargePreview(id: ChargeFxId, x: number, y: number, size: number, center = false): Phaser.GameObjects.GameObject {
    const o = chargePreview(this, id, x, y, size);
    // (16-11-2026, usuario) en la pantalla del diálogo el dibujo va CENTRADO en (x, y), sobre el círculo de luz: el sprite viene anclado
    // en el aro del suelo (abajo) y quedaba arriba del círculo
    if (center && o instanceof Phaser.GameObjects.Image) o.setOrigin(0.5, 0.5);
    return o;
  }

  private toast(msg: string) {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add.text(W / 2, H * 0.5, msg, { ...textStyle(22), align: 'center', wordWrap: { width: W - 80 } }).setOrigin(0.5).setDepth(9000).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 200 });
    this.tweens.add({ targets: t, alpha: 0, delay: 1400, duration: 300, onComplete: () => t.destroy() });
  }
}
