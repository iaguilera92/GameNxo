import { slideAlert } from '../ui/slideAlert';
import { playOp } from '../net/gameOps';
import { isDevMode, PRODUCTION } from '../domain/devMode';
import { isUnlocked } from '../domain/unlocks';
import { loadBackViewLater, registerNxoAnims } from '../objects/NxoActor';
import { GUIDE, guidedStep } from '../domain/tutorial';
import { markTutorialSeen } from '../domain/operations';
import { getProfile, setDefensive } from '../logic/Profile';
import { sfx } from '../fx/sfx';
import { guideFocus, tapHint } from '../ui/guideFocus';
import { drawFadingRays } from '../ui/fadeRays';
import { bakedImage } from '../ui/bakeGfx';
import { releaseSceneTexturesOnExit } from '../ui/sceneTextures';
import { installTapSound } from '../fx/uiSound';
import Phaser from 'phaser';
import { FONT, restartOnResize, textStyle } from '../ui/theme';
import { UI, stadiumBg } from '../ui/ui';
import { arcadeButton } from '../ui/modeButtons';
import { commit, getPlayer, onPlayerChange } from '../domain/playerStore';
import { REROLL_PRICE, ROTATION, rotationWindow, canReroll, offersChangeIn, rerolledThisWeek, shopOffers, apocalipsisInDays, type ShopOffer } from '../domain/shopRotation';
import { type SmashPower, smashOwned, smashPowerDef } from '../domain/smashPowers';
import { BUTTON_ART, queueButtonArt, addDefButton, queueDefButtonArt } from '../ui/buttonArt';
import { elementTexture } from '../ui/AbilityButton';
import { type DefensivePower, defensiveOwned, defensivePowerDef } from '../domain/defensivePowers';
import { drawDefensiveIcon, drawDisc } from '../ui/icons';
import { BP_SEASON, syncSeason } from '../domain/battlePass';
import { bpSeasonInfo } from '../domain/battlePassConfig';
import { GUS } from '../characters/catalog';
import { passHeroSkin, passPortrait, queuePassPortraits, rosterPortrait } from '../characters/passPortrait';
import type { PlayerState } from '../domain/player';
import { openCashConfirmation, playBoughtFx, shopCashButton, shopCashIcon, shopPurchasePanel } from '../ui/ShopPurchaseDialog';
import { type ItemId, type ItemKind, type MascotaId, type StyleId, owns } from '../domain/player';
import { drawRarityFrame } from '../ui/rarity';
import { bakeGraphics, dropBaked } from '../ui/bakeGraphics';
import { CASH_PACKS, LEGENDARY_EMOTE_CLP, RARITY_LABEL, SHOP_ITEMS, isTopRarity, TUTORIAL_DEFENSIVES, TUTORIAL_PRICE, clpFor, clpLabel, priceFor, shopItem, type CashPack, type ItemRarity, type ShopItem } from '../domain/shopCatalog';
import { openShopPreview } from '../ui/ShopPreviewDialog';
import { createZoneDemo } from '../fx/zoneDemo';
import { ZONE_SKINS, type ZoneSkinId, zoneSkinOwned } from '../domain/zoneSkins';
import { createDefensiveDemo, createSpecialDemo, createStyleDemo, queuePowerDemoFx } from '../fx/powerDemo';
import { addBallPreview, ensureBallAnims, queueInfernoArt } from '../fx/InfernoFx';
import { addMeteorPreview, queueApocalipsisArt } from '../fx/apocalipsisCine';
import { queueAuraSmoke } from '../fx/SmashCinematic';
import { infernoPowerDef, type InfernoPower } from '../domain/infernoPowers';
import { type ChargeFxId, chargeFxDef, chargeFxOwned } from '../domain/chargeFx';
import { chargePreview, queueChargeFxArt } from '../fx/chargeFx';
import { fitText } from '../ui/fitText';
import { styleLook } from '../ui/styleLook';
import { createTrailPreview } from '../fx/ballTrailFx';
import { DASH_COOLDOWN, SMASH_COOLDOWN } from '../config';
import { INFERNO } from '../logic/InfernoDrive';
import { claimShopGiftAsync, shopGiftStatus } from '../logic/Ranked';
import { drawGiftIcon, drawXpIcon } from '../ui/wheelArt';
import { EMOTE_ANIM, ensureEmoteAnims, legendaryEmoteArt, queueEmoteArt, type LegendaryEmoteArt } from '../ui/Emotes';
import { shopBlurb } from '../domain/shopBlurbs';
import { passiveOf } from '../domain/characterPassives';
import { drawPassiveIcon } from '../ui/passiveInfo';
import { giftReveal } from '../ui/giftReveal';
import { MASCOTA_CARD_IDS, petArt } from '../mascotas/mascotaArt';
import { msToWeekEnd, weekIdAt } from '../domain/ranked';

/**
 * TIENDA: todo se compra con DINERO (billetes); la cabecera solo muestra ese saldo.
 * Usa el catálogo y las operaciones que ya existían (domain/shopCatalog + domain/operations.purchase):
 * precio, nivel mínimo, disponibilidad y "ya lo tienes" los valida la operación, no la pantalla.
 * Secciones (cada una con su título y línea; las de estilos y habilidades con un (i) que abre su explicación, INFO):
 *   EFECTO PELOTA · CARGANDO GOLPE   se compran y se equipan aquí (también en PERSONAJE)
 *   HABILIDADES ULTI (tarjetas moradas con brillo) · HABILIDADES ESPECIALES · HABILIDADES DEFENSIVAS · DINERO · PASE PREMIUM
 *   Las monedas NO se compran: solo se ganan jugando. El DINERO (billetes) compra todo lo de la tienda.
 *   COSMÉTICOS      catálogo visual; el Premium no procesa pagos sin una integración
 */
const NAVY = 0x0b1733;
const NEON = 0x3a7bff;
const GOLD = 0xffc42e;
/** alto de la cabecera fija (volver, saldos): el contenido se desplaza por debajo */
const HEADER_H = 106; // (21-11-2026, usuario) antes 112: el contenido sube y queda mas junto al titulo
/** prefijo de las texturas de fondos pintados una vez (tarjetas, botones): se quitan al salir de la Tienda */
/** tipos de premio que puede mostrar la presentacion del regalo (giftReveal) */
type GiftKindView = 'coins' | 'coins2v2' | 'cash';
const SHOP_BAKE = 'shop-bake-';
/** Lo comprado en la ventana actual sigue a la vista con el borde verde hasta que cambia la rotación. */
const SHOP_KEEP_KEY = 'shop.keep';
/** (17-11-2026) artículos LEGENDARIOS que SÍ tienen botón VER en la Tienda (los demás legendarios, no) */
const LEGEND_VIEWABLE: ReadonlySet<string> = new Set(['inferno:energy', 'inferno:hurricane', 'smash:dragon', 'smash:kraken', 'smash:lava']);
/** Fondo de las tarjetas de HABILIDADES ULTI: morado degradado con brillo, sin borde. */
const ULTI_TOP = '#8a4cf0';
const ULTI_MID = '#5a22b8';
const ULTI_BOT = '#2a0c63';

/** Explicación de cada sección (se abre con el icono (i) junto a su título). */
const INFO = {
  style: {
    title: 'EFECTO PELOTA',
    text: 'Cambia el color de la estela que deja la pelota en tus golpes normales y el destello de tu raqueta al golpear.\n\nEs solo visual: no cambia la velocidad ni la fuerza. Puedes equiparlo aquí o en PERSONAJE.\n\nDesliza hacia la derecha para ver todos.',
  },
  charge: {
    title: 'CARGANDO GOLPE',
    text: 'Es el aro que aparece bajo tus pies mientras cargas un golpe y que crece con tu potencia.\n\nEs solo visual. Nxo trae el de fuego y Mai el de tulipán.\n\nLa Tienda muestra 3 a la vez y cambia la selección cada 12 horas (si no hay otros, ves los que haya).',
  },
  ulti: {
    title: 'HABILIDADES ULTI',
    text: `La ULTI se carga al ganar ${INFERNO.pointsToCharge} puntos. Al lanzarla, tu golpe sale como una bola de energía.\n\nCada habilidad cambia el elemento de esa bola y sus efectos. La de fuego es gratis.\n\nLa Tienda muestra 3 a la vez y cambia la selección cada 24 horas.`,
  },
  special: {
    title: 'HABILIDADES ESPECIALES',
    text: `El ESPECIAL es tu remate (SMASH) y se recarga cada ${SMASH_COOLDOWN} segundos. Si el rival toca la pelota, sale despedido.\n\nCada habilidad cambia cómo se ve. La de fuego es gratis.\n\nLa Tienda muestra 3 a la vez y cambia la selección cada 12 horas.`,
  },
  defensive: {
    title: 'HABILIDADES DEFENSIVAS',
    text: `El DEFENSIVO te ayuda a llegar a pelotas lejanas y se recarga cada ${DASH_COOLDOWN} segundos.\n\nCada habilidad cambia lo que hace: el DASH (gratis) es un sprint hasta la pelota, el DESTELLO te teletransporta, la SOMBRA cambia tu lugar con un clon, el SUPERSALTO salta hasta ella, el PATINAJE patina dejando un camino de hielo, el RELÁMPAGO (épico) te vuelve un rayo azul neón que deja rayos en el suelo y el IMPACTO (legendario) salta altísimo y cae sobre la pelota envuelto en fuego. Todas devuelven asegurado y se recargan igual.\n\nLa Tienda muestra 3 a la vez y cambia la selección cada 12 horas.`,
  },
  zone: {
    title: 'ZONA',
    text: 'La ZONA se activa sola cuando vas perdiendo: corres más y golpeas mejor por unos puntos.\n\nEl ESTILO DE ZONA solo cambia cómo se ve. La ELÉCTRICA, disponible para todos, es el rayo de luz en los ojos. Los estilos de la Tienda suman un aura alrededor del personaje. Se muestran dos estilos y cambian cada 24 horas.',
  },
  pets: {
    title: 'MASCOTAS',
    text: 'Se muestran dos cartas misteriosas y cambian cada lunes. Las mascotas se desbloquean al llegar a Liga Plata en 1v1 o 2v2; después puedes elegirlas desde PERSONALIZAR. Estas cartas no se pueden voltear.',
  },
} as const;
type Info = (typeof INFO)[keyof typeof INFO];


const ERRORS: Record<string, string> = {
  not_enough_coins: 'No te alcanzan las monedas',
  not_enough_cash: 'No te alcanza el dinero',
  level_too_low: 'Necesitas más nivel',
  already_owned: 'Ya lo tienes',
  not_available: 'Próximamente',
  real_money_only: 'Solo con dinero real',
  not_found: 'Artículo no disponible',
  not_in_shop: 'Ya no está en la Tienda (cambió la selección)',
  price_changed: 'Cambió el precio. Vuelve a abrir la oferta.',
  already_rerolled: 'Ya cambiaste esta sección esta semana (se reinicia el lunes)',
  nothing_to_change: 'Por ahora no hay más ofertas para mostrar aquí',
};

export class ShopScene extends Phaser.Scene {
  private body!: Phaser.GameObjects.Container;
  private cashText!: Phaser.GameObjects.Text;
  private modal: Phaser.GameObjects.GameObject[] = [];
  /** desplazamiento vertical del contenido (la tienda es más alta que la pantalla) */
  private scrollY = 0;
  /** tarjetas del contenido con su franja vertical: las que quedan fuera de pantalla se ocultan (no se dibujan ni redibujan sus efectos) */
  private cull: { c: Phaser.GameObjects.Container; y0: number; y1: number }[] = [];
  /** tweens de las tarjetas (objetivos que no son objetos de juego): se quitan al reconstruir para que no queden huérfanos */
  private cardTweens: Phaser.Tweens.Tween[] = [];
  private maxScroll = 0;
  /** posición (en el contenido) de la sección REGALO GRATIS: destino de la flecha GRATIS */
  private giftY = 0;
  /** (cambio 832) cobrando el regalo (esperando al servidor) */
  private giftBusy = false;
  private freeArrow?: Phaser.GameObjects.Container;
  private giftTimer?: Phaser.Time.TimerEvent;
  private rotTimer?: Phaser.Time.TimerEvent;
  private dragMoved = false;
  private styleIndex = 0;
  private carousels: { bounds: Phaser.Geom.Rectangle; step: (direction: number) => void }[] = [];
  private shopEmoteArt: LegendaryEmoteArt[] = [];
  /** cuenta atrás de las categorías que rotan y lo que mostraban al dibujarse (si cambia, se reconstruye) */
  private rotLabels: { t: Phaser.GameObjects.Text; kind: ItemKind }[] = [];
  private rotSig = '';
  private petTimerLabel?: Phaser.GameObjects.Text;

  constructor() {
    super('Shop');
  }

  preload() {
    // (03-12-2026, usuario) botón COMPRAR con imagen (tools/build-buy-button.mjs): azul y dorado (legendarias)
    for (const k of ['btn-comprar', 'btn-comprar-oro']) if (!this.textures.exists(k)) this.load.image(k, `assets/${k}.webp`);
    if (!this.textures.exists('daily-gift-art')) this.load.image('daily-gift-art', 'assets/regalo.webp'); // (03-12-2026) REGALO GRATIS
    releaseSceneTexturesOnExit(this); // (25-11-2026) sus imágenes propias se liberan al salir (ui/sceneTextures.ts)
    queuePowerDemoFx(this.load); // (09-12-2026) efectos del partido que dibujan las demostraciones EN ACCIÓN (fx/powerDemo.ts)
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (!this.textures.exists('pase-fondo')) this.load.image('pase-fondo', 'assets/fondo-pase.webp'); // (03-12-2026, usuario) mismo fondo que el pase
    if (!this.textures.exists('shop-title')) this.load.image('shop-title', 'assets/tienda-titulo.webp');
    if (!this.textures.exists('cash-1')) this.load.image('cash-1', 'assets/dinero-virtual-1.webp'); // icono de DINERO (16-11-2026)
    if (!this.textures.exists('icon-zona')) this.load.image('icon-zona', 'assets/icon-zona.webp'); // cards de ZONA (recoloreada por estilo)
    if (!this.textures.exists('cash-pack')) this.load.image('cash-pack', 'assets/dinero-fardo-chico.webp'); // precios de más de 1
    // (21-11-2026, usuario) imagen de cada card de DINERO desde la 3.ª: 3.ª = virtual-2, 4.ª y 5.ª = virtual-3, 6.ª = virtual-5
    for (const n of [2, 3, 5]) if (!this.textures.exists(`cash-${n}`)) this.load.image(`cash-${n}`, `assets/dinero-virtual-${n}.webp`);
    // retrato de Mai (premio mayor del Pase, en OFERTAS): ya lo carga BootScene; solo se descarga si falta
    if (!this.textures.exists('oferta-emotes')) this.load.image('oferta-emotes', 'assets/oferta-emotes.webp'); // fondo de la oferta de EMOTES LEGENDARIOS
    if (!this.textures.exists('oferta-efectos-pelota')) this.load.image('oferta-efectos-pelota', 'assets/oferta-efectos-pelota.webp');
    queueEmoteArt(this.load); // emotes legendarios animados de esa oferta
    queueApocalipsisArt(this.load, true); // (13-12-2026) la roca y el fuego del meteorito para la card de la ULTI APOCALIPSIS
    queuePassPortraits(this); // retrato del personaje del Pase (tarjeta del Pase)
    if (!this.textures.exists('shop-pj-card')) this.load.image('shop-pj-card', 'assets/tienda-pj-violeta.png'); // (12-12-2026) encabezado violeta; cuerpo y franja inferior conservan sus colores
    queueDefButtonArt(this.load); // (09-12-2026) botones de los DEFENSIVOS
    queueAuraSmoke(this.load); // (09-12-2026) humo de la pose de carga del ESPECIAL (EN ACCIÓN)
    queueInfernoArt(this.load); // bolas de los poderes (vista previa)
    queueChargeFxArt(this.load, ['fire', 'energy', 'hielo', 'light', 'wild', 'glitch', 'tulip', 'shadow', 'luz', 'time', 'pulso', 'volcan', 'galaxia', 'arena']); // aros de carga (vista previa)
    queueButtonArt(this.load); // botón SMASH (vista previa de sus poderes)
    // sonidos del partido que usan las demostraciones EN ACCIÓN (fx/powerDemo.ts): carga, golpe y golpe de la ULTI
    for (const [k, file] of [['cargando', 'mp3/cargando.mp3'], ['inferno-hit', 'mp3/inferno.mp3'], ['golpe-fuerte', 'mp3/golpe-fuerte.mp3']] as const) if (!this.cache.audio.exists(k)) this.load.audio(k, file);
  }

  /** al entrar: a qué sección baja sola ('cash' = DINERO; viene del + del menú) */
  private scrollTo: string | null = null;
  /** y de la sección DINERO dentro del contenido */
  private cashY = 0;
  /** y de cada sección (para llegar a ella desde PERSONALIZAR: init({ scrollTo })) */
  private sectionY: Record<string, number> = {};

  init(data?: { scrollTo?: string }) {
    this.scrollTo = data?.scrollTo ?? null;
    this.scrollY = 0;
  }

  create() {
    registerNxoAnims(this); // (14-12-2026) como PERSONALIZAR: las animaciones de los personajes ya cargados, listas para las demos EN ACCIÓN
    loadBackViewLater(this, getProfile().skin); // (26-11-2026) tu personaje de espaldas para las demos EN ACCIÓN, sin frenar la pantalla
    const W = this.scale.width;
    restartOnResize(this);
    installTapSound(this); // clic de interfaz en cada botón / diálogo
    this.cameras.main.fadeIn(200, 0, 0, 0);
    // (03-12-2026, usuario) mismo fondo que el PASE DE TEMPORADA (fondo-pase.webp) cubriendo la pantalla
    if (this.textures.exists('pase-fondo')) {
      const fb = this.add.image(W / 2, this.scale.height / 2, 'pase-fondo').setScrollFactor(0);
      fb.setScale(Math.max(W / fb.width, this.scale.height / fb.height));
    } else stadiumBg(this, 0.55);
    this.modal = [];
    this.shopGuide = !isDevMode() && guidedStep(getPlayer().level, getPlayer().tutorial) === 'shop'; // (26-11-2026) antes de construir (el REGALO de la guia)
    // (cambio 966, usuario) nivel 5 del tutorial: si no alcanza para el DEFENSIVO (menos de 20), el dinero se completa hasta 20 (lo valida el
    // servidor: domain/operations.ts topUpTutorialShopCash). Antes de construir, para que la cabecera ya muestre el dinero
    if (this.shopGuide) playOp('tutorial.dinero', []);
    ensureBallAnims(this);

    // ---------------------------------------------------------------- cabecera
    // el contenido pasa por DEBAJO de la cabecera: una copia del fondo (recortada a la cabecera) lo tapa. Antes: máscara de geometría
    // sobre todo el contenedor (stencil en cada fotograma, caro en el móvil).
    this.headerCover(W);
    const n0 = this.children.length;
    const headY = 64;
    this.backButton(54, headY, () => {
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    });
    // título centrado (ancho mínimo de pantalla 720: no choca con volver ni con el saldo)
    const titleW = Math.min(250, Math.max(150, W - 250));
    this.add.image(W / 2, headY - 3, 'shop-title').setDisplaySize(titleW, titleW / 3);
    this.cashPill(W - 26, headY);
    this.children.list.slice(n0).forEach((o) => (o as Phaser.GameObjects.GameObject & { setDepth(v: number): unknown }).setDepth(11)); // cabecera sobre la cubierta

    this.body = this.add.container(0, 0);
    this.styleIndex = 0;
    ensureEmoteAnims(this);
    this.shopEmoteArt = Phaser.Utils.Array.Shuffle(legendaryEmoteArt(this));
    this.build();
    // cuenta atrás de lo que rota y cambio de selección (3 a la vez; CARGANDO / ESPECIAL / DEFENSIVO cada 12 h, ULTI cada 24 h)
    this.rotTimer = this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickRotation() });
    this.setupScroll();
    this.makeFreeArrow();
    // viene del + del dinero: tras el fundido, el contenido baja con el scroll (animado) hasta la sección DINERO
    // (03-12-2026, usuario) también desde PERSONALIZAR (EN TIENDA): a la sección de ese poder
    const goY = this.scrollTo === 'cash' ? this.cashY : this.scrollTo ? this.sectionY[this.scrollTo] : undefined;
    if (goY !== undefined) {
      const target = Math.min(this.maxScroll, Math.max(0, goY - HEADER_H - 24));
      this.time.delayedCall(450, () => {
        if (!this.sys.isActive()) return;
        const from = { v: 0 };
        this.tweens.add({ targets: from, v: target, duration: 1500, ease: 'Cubic.easeInOut', onUpdate: () => this.setScroll(from.v) });
      });
    }
    if (this.shopGuide) {
      this.guideBlock(); // (02-12-2026) nada se toca hasta que la guía muestre su paso
      this.time.delayedCall(450, () => this.shopGuideStep());
    }
    const off = onPlayerChange(() => this.refreshCash());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off();
      dropBaked(this, SHOP_BAKE);
    });
  }

  // ================================================================ contenido
  private build() {
    const W = this.scale.width;
    // lo anterior se va entero: sus tweens también (los de objetos dentro de las tarjetas y los de objetos sueltos)
    this.cardTweens.forEach((t) => t.remove());
    this.cardTweens = [];
    this.carousels = [];
    const dead: Phaser.GameObjects.GameObject[] = [];
    const collect = (o: Phaser.GameObjects.GameObject) => {
      dead.push(o);
      (o as Phaser.GameObjects.Container).list?.forEach(collect);
    };
    this.body.list.forEach(collect);
    if (dead.length) this.tweens.killTweensOf(dead);
    this.body.removeAll(true);
    this.cull = [];
    this.body.y = 0;
    let y = 120; // (21-11-2026, usuario) antes 150: el Pase (y todo lo de abajo) sube, mas junto al titulo
    // cada título lleva su línea; los de estilos y habilidades, además, un (i) que abre su explicación (INFO)
    const titleGap = 34; // del título a sus tarjetas (21-11-2026, usuario: antes 44, menos aire bajo el título)

    const ch = 300;
    // ---------------------------------------------------------------- ofertas: el Pase de Batalla, primero y en grande
    // (una sola tarjeta del alto y el ancho de la fila de EFECTO PELOTA)
    // (con el Pase terminado no hay oferta: la sección no sale)
    if (isUnlocked('pass', getPlayer().level) && !bpSeasonInfo().over) {
      // (21-11-2026, usuario) sin título OFERTAS: la tarjeta del Pase sube a su lugar
      this.passOffer(30, y, W - 60, ch, syncSeason(getPlayer() as PlayerState).bp.premium);
      this.reg(y, ch);
      y += ch + 52;
    }
    // lo que rota (CARGANDO GOLPE, ESPECIAL, DEFENSIVO cada 12 h; ULTI cada 24 h): 3 a la vez, igual para todos (domain/shopRotation.ts)
    const now = Date.now();
    this.rotLabels = [];
    this.petTimerLabel = undefined;
    this.rotSig = this.rotationSignature(now);
    const gap = 14;
    // 3 tarjetas por fila: si hay menos (no hay otros que mostrar), quedan centradas
    const cols3 = (n: number) => {
      const w = (W - 60 - gap * 2) / 3;
      const x0 = 30 + (W - 60 - (n * w + (n - 1) * gap)) / 2;
      return { w, x: (i: number) => x0 + i * (w + gap) };
    };

    // ---------------------------------------------------------------- personajes (21-11-2026, usuario)
    const characterOffers = this.shopCharacters(now);
    // Sin personajes en oferta, la sección no sale.
    const heroes = [...characterOffers];
    if (heroes.length) {
      this.sectionTitle(W, y, 'NUEVOS PERSONAJES', undefined, { kind: 'skin', now });
      y += titleGap;
      const columns = Math.max(2, heroes.length);
      const hw = Math.min(330, (W - 60 - (columns - 1) * gap) / columns);
      const hh = (hw * 1451) / 961;
      const hx0 = (W - heroes.length * hw - (heroes.length - 1) * gap) / 2;
      heroes.forEach((hero, i) => this.characterCard(hx0 + i * (hw + gap), y, hw, hh, hero));
      this.reg(y, hh);
      y += hh + 52;
    }
    const player = getPlayer();
    const availableEmotes = this.shopEmoteArt.filter(({ item }) => !owns(player, item));
    const emotes: LegendaryEmoteArt[] = [];
    for (const art of availableEmotes) {
      if (emotes.some((emote) => emote.skin === art.skin)) continue;
      emotes.push(art);
      if (emotes.length === 6) break;
    }
    if (emotes.length < 6) emotes.push(...availableEmotes.filter((art) => !emotes.includes(art)).slice(0, 6 - emotes.length));
    if (emotes.length) {
      this.sectionTitle(W, y, 'REACCIONES LEGENDARIAS');
      y += titleGap;
      this.emoteOffer(30, y, W - 60, ch, emotes);
      this.reg(y, ch);
      y += ch + 52;
    }
    // ---------------------------------------------------------------- cargando golpe (aro al cargar)
    this.sectionY.charge = y;
    this.sectionTitle(W, y, 'CARGANDO GOLPE', INFO.charge, { kind: 'charge', now });
    y += titleGap;
    const charges = shopOffers('charge', now, this.offerView());
    const cc = cols3(charges.length);
    charges.forEach((it, i) => {
      this.chargeCard(cc.x(i), y, cc.w, ch, it);
      this.reg(y, ch);
    });
    y += ch + 52;

    // ---------------------------------------------------------------- poderes de la ULTI (antes INFERNO)
    this.sectionY.inferno = y;
    this.sectionTitle(W, y, 'HABILIDADES ULTI', INFO.ulti, { kind: 'inferno', now });
    y += titleGap;
    // (13-12-2026, usuario) la ULTI APOCALIPSIS no entra en la fila: va en su tarjeta ancha de abajo, que se ve todos los días
    const allPowers = shopOffers('inferno', now, this.offerView());
    const powers = allPowers.filter((it) => it.rarity !== 'apocalipsis');
    const pc = cols3(powers.length);
    powers.forEach((it, i) => {
      this.powerCard(pc.x(i), y, pc.w, ch, it, i);
      this.reg(y, ch);
    });
    y += ch + 22;
    const apocH = 210;
    if (this.apocalipsisCard(30, y, W - 60, apocH, allPowers.find((it) => it.rarity === 'apocalipsis'), now)) {
      this.reg(y, apocH);
      y += apocH;
    }
    y += 30;

    // ---------------------------------------------------------------- poderes del ESPECIAL y del DEFENSIVO
    this.sectionY.smash = y;
    this.sectionTitle(W, y, 'HABILIDADES ESPECIALES', INFO.special, { kind: 'smash', now });
    y += titleGap;
    // 3 a la vez (el FUEGO es gratis y no entra en la rotación: se elige en PERSONALIZAR)
    const smashItems = shopOffers('smash', now, this.offerView());
    const sc = cols3(smashItems.length);
    const smashH = 270;
    smashItems.forEach((it, i) => {
      this.smashCard(sc.x(i), y, sc.w, smashH, it.id.split(':')[1] as SmashPower, it);
      this.reg(y, smashH);
    });
    y += smashH + 52;
    this.sectionY.defensive = y;
    this.sectionTitle(W, y, 'HABILIDADES DEFENSIVAS', INFO.defensive, { kind: 'defensive', now });
    y += titleGap;
    const defs = shopOffers('defensive', now, this.offerView());
    const dc = cols3(defs.length);
    const dh = 270;
    this.defRect = { x: dc.x(0), y, w: dc.w, h: dh };
    this.defXs = defs.map((_, i) => dc.x(i));
    defs.forEach((it, i) => {
      this.defensiveCard(dc.x(i), y, dc.w, dh, it);
      this.reg(y, dh);
    });
    y += dh + 52;
    // ---------------------------------------------------------------- efecto pelota (estela de los golpes)
    this.sectionY.style = y;
    this.sectionTitle(W, y, 'EFECTO PELOTA', INFO.style);
    y += titleGap;
    const styles = shopOffers('style', now, this.offerView());
    if (styles.length) {
      this.styleOffer(30, y, W - 60, ch, styles);
      this.reg(y, ch);
    }
    y += ch + 52;

    // ---------------------------------------------------------------- ESTILOS DE ZONA (16-11-2026): Eléctrica (de todos), Fuego (épica), Sombra (legendaria)
    // Dos cartas con rotación diaria y contador.
    this.sectionY.zone = y;
    this.sectionTitle(W, y, 'ZONA', INFO.zone, { kind: 'zone', now });
    y += titleGap;
    const zoneItems = shopOffers('zone', now, this.offerView());
    // (21-11-2026, usuario) las 2 cards ocupan TODO el ancho (el mismo que 3 cards de DEFENSIVO), no 2 tercios centrados
    const zn = Math.max(1, zoneItems.length);
    const zw = (W - 60 - gap * (zn - 1)) / zn;
    const zc = { w: zw, x: (i: number) => 30 + i * (zw + gap) };
    const zh = 270;
    zoneItems.forEach((zit, i) => {
      this.zoneCard(zc.x(i), y, zc.w, zh, zit.id.split(':')[1] as ZoneSkinId, zit);
      this.reg(y, zh);
    });
    y += zh + 52;
    // ---------------------------------------------------------------- MASCOTAS: bloqueadas hasta llegar a Plata (1v1 o 2v2)
    this.sectionY.pets = y;
    this.sectionTitle(W, y, 'MASCOTAS', INFO.pets, undefined, true); // título e icono a la izquierda (como las categorías con reloj)
    this.petRotationPill(W, y, msToWeekEnd(now));
    y += titleGap;
    const petGap = 14;
    const petW = (W - 60 - petGap) / 2;
    const petH = 250;
    const week = weekIdAt(now);
    const weekNumber = Math.floor(Date.parse(`${week}T00:00:00Z`) / 86_400_000);
    const petStart = ((weekNumber % MASCOTA_CARD_IDS.length) + MASCOTA_CARD_IDS.length) % MASCOTA_CARD_IDS.length;
    const weeklyPets = [MASCOTA_CARD_IDS[petStart], MASCOTA_CARD_IDS[(petStart + 1) % MASCOTA_CARD_IDS.length]];
    weeklyPets.forEach((id, i) => {
      const px = 30 + i * (petW + petGap);
      this.petCard(px, y, petW, petH, id, false); // (usuario) siempre GRIS con DESBLOQUEAR LIGA PLATA, también en modo desarrollo o con Plata
      this.reg(y, petH);
    });
    y += petH + 52;
    // ---------------------------------------------------------------- dinero (se compra con CLP)
    this.cashY = y;
    this.sectionTitle(W, y, 'DINERO');
    y += titleGap;
    // cuadrícula de 3 columnas (como la tienda de gemas de Brawl Stars)
    const packCols = 3;
    const packW = (W - 60 - gap * (packCols - 1)) / packCols;
    const packH = Math.round(packW * 1.1); // (21-11-2026, usuario) antes 0.92: más alto de la parte morada para que la imagen no choque con la cantidad (la blanca sigue en 30 %)
    CASH_PACKS.forEach((p, i) => {
      const py = y + Math.floor(i / packCols) * (packH + gap);
      this.cashPackCard(30 + (i % packCols) * (packW + gap), py, packW, packH, p, i);
      this.reg(py, packH);
    });
    y += Math.ceil(CASH_PACKS.length / packCols) * (packH + gap) - gap;
    y += 52;

    // ---------------------------------------------------------------- regalo gratis (al final; la flecha GRATIS lleva aquí)
    this.giftY = y - 30;
    this.sectionTitle(W, y, 'REGALO GRATIS');
    y += titleGap;
    const giftH = 190;
    this.giftCard(30, y, W - 60, giftH);
    this.reg(y, giftH);
    y += giftH;
    this.maxScroll = Math.max(0, y + 36 - this.scale.height);
    this.scrollY = Math.min(this.scrollY, this.maxScroll);
    this.body.y = -this.scrollY;
    this.cullCards();
  }

  /** Qué muestra ahora cada categoría que rota (para saber si hay que reconstruir la Tienda al cambiar). */
  private rotationSignature(now: number) {
    const offers = (['skin', 'charge', 'inferno', 'smash', 'defensive', 'zone'] as ItemKind[])
      .map((k) => shopOffers(k, now, this.offerView()).map((i) => `${i.id}:${i.price}`).join(','));
    const player = getPlayer();
    const ownedLegendaryEmotes = this.shopEmoteArt.filter(({ item }) => owns(player, item)).map(({ item }) => item);
    return [...offers, ...ownedLegendaryEmotes, weekIdAt(now)].join('|');
  }

  /** ancho de la píldora del contador de ofertas (a la derecha del título de las categorías que rotan) */
  private static readonly ROT_PILL_W = 168;

  /**
   * (18-11-2026, usuario) Contador de las ofertas que rotan: píldora roja con reloj y "04:12:09", a la DERECHA en la misma
   * fila del título (antes "NUEVOS EN …" chico bajo el título: no se veía). Late suave para que se note que se acaban.
   */
  private rotationPill(W: number, y: number, kind: ItemKind, ms: number) {
    const pw = ShopScene.ROT_PILL_W;
    const ph = 38;
    const cx = W - 30 - pw / 2;
    const c = this.add.container(cx, y);
    const glow = this.add.graphics();
    glow.lineStyle(8, 0xff4a3a, 0.3).strokeRoundedRect(-pw / 2 - 2, -ph / 2 - 2, pw + 4, ph + 4, ph / 2 + 2);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2 + 2, -ph / 2 + 4, pw, ph, ph / 2);
    g.fillStyle(0x0a1638, 1).fillRoundedRect(-pw / 2 - 3, -ph / 2 - 3, pw + 6, ph + 6, ph / 2 + 3);
    g.fillStyle(0xc4192e, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
    g.fillStyle(0xffffff, 0.18).fillRoundedRect(-pw / 2 + 8, -ph / 2 + 3, pw - 16, ph * 0.38, ph / 4);
    g.lineStyle(2, 0xff8a7a, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
    // reloj
    const ix = -pw / 2 + 22;
    const clock = this.add.graphics({ x: ix, y: 0 });
    clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 11);
    clock.fillStyle(0xc4192e, 1).fillCircle(0, 0, 8);
    clock.lineStyle(2.5, 0xffffff, 1).lineBetween(0, 0, 0, -6).lineBetween(0, 0, 4.5, 2);
    const t = this.add.text(ix + 18, 1, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#5a0812', strokeThickness: 4 }).setOrigin(0, 0.5).setLetterSpacing(1);
    c.add([glow, g, clock, t]);
    this.body.add(c);
    this.tweens.add({ targets: glow, alpha: { from: 1, to: 0.25 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: clock, scale: { from: 1, to: 1.15 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.rotLabels.push({ t, kind });
    this.setRotationText(t, ms);
    // (21-11-2026, usuario) tocar el reloj: CAMBIAR las ofertas de esta categoría pagando dinero (una vez por semana)
    c.setSize(pw, ph).setInteractive({ useHandCursor: true });
    c.on('pointerup', this.tap(() => this.rerollDialog(kind)));
  }

  /** Reloj de las dos cartas misteriosas de MASCOTAS: rotan automáticamente cada lunes. */
  private petRotationPill(W: number, y: number, ms: number) {
    const pw = 184;
    const ph = 38;
    const cx = W - 30 - pw / 2;
    const c = this.add.container(cx, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2 + 2, -ph / 2 + 4, pw, ph, ph / 2);
    g.fillStyle(0x0a1638, 1).fillRoundedRect(-pw / 2 - 3, -ph / 2 - 3, pw + 6, ph + 6, ph / 2 + 3);
    g.fillStyle(0x5d626d, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
    g.fillStyle(0xffffff, 0.16).fillRoundedRect(-pw / 2 + 8, -ph / 2 + 3, pw - 16, ph * 0.38, ph / 4);
    g.lineStyle(2, 0xb4b9c6, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
    const ix = -pw / 2 + 22;
    const clock = this.add.graphics({ x: ix, y: 0 });
    clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 11);
    clock.fillStyle(0x5d626d, 1).fillCircle(0, 0, 8);
    clock.lineStyle(2.5, 0xffffff, 1).lineBetween(0, 0, 0, -6).lineBetween(0, 0, 4.5, 2);
    this.petTimerLabel = this.add.text(ix + 18, 1, '', { fontFamily: FONT, fontSize: '21px', color: '#ffffff', stroke: '#23262d', strokeThickness: 4 }).setOrigin(0, 0.5);
    c.add([g, clock, this.petTimerLabel]);
    this.body.add(c);
    this.tweens.add({ targets: clock, scale: { from: 1, to: 1.15 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.setPetDaysText(this.petTimerLabel, ms);
  }

  /**
   * (10-12-2026, usuario) el reloj de MASCOTAS en DÍAS, no en horas: las cartas cambian cada lunes, así que dice "2 DÍAS" / "1 DÍA" (los días que
   * faltan para el lunes, redondeados hacia arriba: con menos de 24 h dice 1 DÍA)
   */
  private setPetDaysText(t: Phaser.GameObjects.Text, ms: number) {
    const days = Math.max(1, Math.ceil(ms / 86_400_000));
    t.setText(days === 1 ? '1 DÍA' : `${days} DÍAS`);
    t.setColor(days === 1 ? '#ffe14d' : '#ffffff'); // el último día, en amarillo
  }

  private setRotationText(t: Phaser.GameObjects.Text, ms: number) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const two = (n: number) => String(n).padStart(2, '0');
    t.setText(`${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`);
    // última hora: en amarillo (se acaban ya)
    t.setColor(s < 3600 ? '#ffe14d' : '#ffffff');
  }

  /** Una vez por segundo: cuenta atrás de las categorías que rotan; si cambió la selección, se dibuja la nueva. */
  private tickRotation() {
    if (!this.sys.isActive()) return;
    const now = Date.now();
    if (this.rotationSignature(now) !== this.rotSig) {
      this.build();
      return;
    }
    for (const l of this.rotLabels) {
      const ms = offersChangeIn(l.kind, now);
      if (ms !== null) this.setRotationText(l.t, ms);
    }
    if (this.petTimerLabel?.active) this.setPetDaysText(this.petTimerLabel, msToWeekEnd(now));
  }

  /** Apunta la última tarjeta creada en el contenido con su franja vertical (para ocultarla fuera de pantalla). */
  private reg(y0: number, h: number) {
    const c = this.body.list[this.body.length - 1];
    if (c instanceof Phaser.GameObjects.Container) this.cull.push({ c, y0, y1: y0 + h });
  }

  /** Oculta las tarjetas que quedan fuera de la pantalla (y por tanto sus efectos): solo se dibuja lo que se ve. */
  private cullCards() {
    const H = this.scale.height;
    const top = this.scrollY + HEADER_H - 40;
    const bottom = this.scrollY + H + 40;
    for (const e of this.cull) {
      const vis = e.y1 > top && e.y0 < bottom;
      if (e.c.visible !== vis) e.c.setVisible(vis);
    }
  }

  /** Envuelve un clic del contenido: se ignora si fue un arrastre (scroll), si el puntero está sobre la cabecera o hay un diálogo. */
  private tap<A extends unknown[]>(fn: (...a: A) => void) {
    return (...a: A) => {
      if (this.dragMoved || this.modal.length) return;
      if (this.input.activePointer.y < HEADER_H) return;
      fn(...a);
    };
  }

  /**
   * (08-12-2026, usuario: "sigo sin ver la imagen") el DIBUJO de un artículo, centrado en (x, y) y de `size` px como mucho, el mismo de su card:
   * DEFENSIVO / ESPECIAL su botón, CARGANDO su aro animado, ULTI su bola, ESTILO la pelota con su estela, ZONA su rostro. Para ¡DESBLOQUÉALO! y ¡COMPRADO!
   */
  private itemArt(it: ShopItem) {
    const [kind, id] = it.id.split(':');
    return (x: number, y: number, size: number): Phaser.GameObjects.GameObject | undefined => {
      if (kind === 'defensive') {
        const img = addDefButton(this, x, y, id as DefensivePower, size * 0.42);
        if (img) return img;
        const def = defensivePowerDef(id as DefensivePower);
        const g = this.add.graphics({ x, y });
        drawDisc(g, size * 0.42, def.color, 0x1b3a6b);
        drawDefensiveIcon(g, id as DefensivePower, size * 0.42);
        return g;
      }
      if (kind === 'smash') {
        const key = BUTTON_ART.smash.key;
        if (!this.textures.exists(key)) return undefined;
        return this.add.image(x, y, elementTexture(this, key, id as SmashPower) ?? key).setDisplaySize(size * 0.85, size * 0.85);
      }
      if (kind === 'charge') return chargePreview(this, id as ChargeFxId, x, y + size * 0.15, size);
      // (15-12-2026, usuario) METEORO: la roca con su fuego, entera (su fuego sube mucho: se baja y se achica para que no choque con el borde del diálogo)
      if (kind === 'inferno' && id === 'apocalipsis') {
        const m = addMeteorPreview(this, x, y + size * 0.22, size * 0.62);
        if (m) return m;
      }
      if (kind === 'inferno') return addBallPreview(this, x, y, id as InfernoPower, size, size * 0.8, true, infernoPowerDef(id as InfernoPower).color);
      if (kind === 'style') {
        const c = this.add.container(0, 0);
        this.trailPreview(c, x, y, size, id as StyleId);
        return c;
      }
      if (kind === 'zone') {
        const key = this.zoneIconTex(id as ZoneSkinId);
        if (!key) return undefined;
        const img = this.add.image(x, y, key);
        return img.setScale(size * 0.8 / Math.max(img.width, img.height));
      }
      if (kind === 'skin') {
        // (10-12-2026, usuario) PERSONAJE: su RETRATO (el de su card), de cuerpo entero y centrado por su caja visible; algo más alto que los demás dibujos
        const p = rosterPortrait(id);
        if (!p || !this.textures.exists(p.key)) return undefined;
        const sc = (size * 1.4) / (p.box.y1 - p.box.y0);
        const bx = (p.box.x0 + p.box.x1) / 2;
        const by = (p.box.y0 + p.box.y1) / 2;
        return this.add.image(x + (p.w / 2 - bx) * sc, y + (p.h / 2 - by) * sc, p.key).setScale(sc);
      }
      return undefined;
    };
  }

  /** Desplaza el contenido a `v` (acotado). */
  private setScroll(v: number) {
    if (this.scrollLock) return; // (26-11-2026) guía de la tienda: pantalla fija en los defensivos
    this.scrollY = Phaser.Math.Clamp(v, 0, this.maxScroll);
    this.body.y = -this.scrollY;
    this.cullCards();
    // la flecha GRATIS se esconde al llegar abajo (ya se ve el regalo)
    if (this.freeArrow) this.freeArrow.setVisible(this.scrollY < Math.min(this.maxScroll, this.giftY - 200));
  }

  /**
   * REGALO GRATIS: una vez al día unas monedas gratis (5, a veces 10 o 15; domain/shopGift.ts). Disponible: botón
   * RECOGER que late. Ya recogido: cuenta atrás hasta el próximo (reinicio 23:59 hora de Chile).
   */
  private giftCard(x: number, y: number, w: number, h: number) {
    const st = { ...shopGiftStatus(), available: this.giftAvailable() };
    const c = this.add.container(0, 0);
    this.body.add(c);
    // (21-11-2026, usuario) fondo VERDE con degradado completo, sin bordes; el premio es sorpresa (no se dice cuántas monedas)
    const GIFT = 0x35c85a;
    const gk = `gift-grad-${Math.round(w)}x${Math.round(h)}`;
    if (!this.textures.exists(gk)) {
      const tex = this.textures.createCanvas(gk, Math.round(w), Math.round(h));
      if (tex) {
        const ctx = tex.getContext();
        const bw = Math.round(w);
        const bh = Math.round(h);
        const r = 20;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(bw, 0, bw, bh, r);
        ctx.arcTo(bw, bh, 0, bh, r);
        ctx.arcTo(0, bh, 0, 0, r);
        ctx.arcTo(0, 0, bw, 0, r);
        ctx.closePath();
        const lin = ctx.createLinearGradient(0, 0, bw * 0.3, bh);
        lin.addColorStop(0, '#6fe88a');
        lin.addColorStop(0.5, '#2fae4f');
        lin.addColorStop(1, '#0f5a2a');
        ctx.fillStyle = lin;
        ctx.fill();
        tex.refresh();
      }
    }
    c.add(this.add.image(x + w / 2, y + h / 2, gk).setDisplaySize(w, h));
    const cx = x + w / 2;
    // (03-12-2026, usuario) el regalo es nuestra imagen (assets/regalo.webp, la del PREMIO DIARIO); sin ella, el dibujo de siempre
    let ic: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
    // (07-12-2026, usuario) ya reclamado: sin el regalo; en el medio RECLAMADO con reloj y "Próximo en …"
    if (!st.available) ic = this.add.graphics().setVisible(false);
    else if (this.textures.exists('daily-gift-art')) ic = this.add.image(cx, y + h * 0.55, 'daily-gift-art').setDisplaySize(118, 118);
    else {
      ic = this.add.graphics({ x: cx, y: y + h * 0.55 }).setScale(1.25);
      drawGiftIcon(ic, 40);
    }
    c.add(ic);
    if (st.available) this.tweens.add({ targets: ic, angle: { from: -6, to: 6 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.giftTimer?.remove();
    this.giftTimer = undefined;
    if (st.available) {
      // "¡RECLAMAR!" arriba (como el pase) y la card entera recoge el regalo
      const pill = this.add.container(cx, y + 30);
      const pg = this.add.graphics();
      pg.fillStyle(0x0a3a18, 1).fillRoundedRect(-66, -16, 132, 32, 16);
      pg.fillStyle(GIFT, 1).fillRoundedRect(-63, -14, 126, 28, 14);
      pill.add([pg, this.add.text(0, 0, '¡RECLAMAR!', { fontFamily: FONT, fontSize: '17px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 4 }).setOrigin(0.5)]);
      c.add(pill);
      this.tweens.add({ targets: pill, scale: { from: 1, to: 1.08 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const hit = this.add.zone(cx, y + h / 2, w, h).setInteractive({ useHandCursor: true });
      hit.on('pointerup', this.tap(() => void this.claimGift()));
      c.add(hit);
    } else {
      // ya recogido: atenuada y con la cuenta atrás arriba
      const dim = this.add.graphics();
      dim.fillStyle(0x02060f, 0.35).fillRoundedRect(x, y, w, h, 20);
      c.add(dim);
      const cy = y + h / 2;
      const done = this.add.text(cx + 22, cy - 16, 'RECLAMADO', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(2);
      // reloj a la izquierda del texto
      const clock = this.add.graphics({ x: done.x - done.width / 2 - 26, y: cy - 16 });
      clock.fillStyle(0x0a3a18, 1).fillCircle(0, 2, 19);
      clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 18);
      clock.fillStyle(0x2fae4f, 1).fillCircle(0, 0, 14);
      clock.lineStyle(3.5, 0xffffff, 1).lineBetween(0, 0, 0, -9).lineBetween(0, 0, 7, 3);
      clock.fillStyle(0xffffff, 1).fillCircle(0, 0, 2.5);
      const left = this.add.text(cx, cy + 30, '', { fontFamily: FONT, fontSize: '22px', color: '#e8ffe9', stroke: '#0a3a18', strokeThickness: 5 }).setOrigin(0.5);
      c.add([clock, done, left]);
      const paint = () => {
        const ms = shopGiftStatus().nextMs;
        if (ms <= 0) {
          this.build(); // ya hay regalo nuevo
          return;
        }
        const hh = Math.floor(ms / 3600_000);
        const mm = Math.floor((ms % 3600_000) / 60_000);
        if (left.active) left.setText(hh > 0 ? `Próximo en ${hh} h` : `Próximo en ${mm} min`);
      };
      paint();
      this.giftTimer = this.time.addEvent({ delay: 30_000, loop: true, callback: paint });
    }
  }

  /** Recoge el regalo: monedas que saltan, "+N MONEDAS" y la tarjeta pasa a la cuenta atrás. */
  private async claimGift() {
    if (this.giftBusy) return;
    const guideGift = this.guideGiftPending();
    // (cambio 832) el regalo se sortea: con el servidor, lo decide él (sin conexión no se cobra)
    this.giftBusy = true;
    const res = await claimShopGiftAsync(guideGift); // (26-11-2026, usuario) el de la guía también es monedas (1v1 o 2V2), no dinero
    this.giftBusy = false;
    if (!this.scene.isActive()) return;
    if (!res.ok) {
      if (res.error === 'sin_conexion') this.toast('Sin conexión. Toca otra vez');
      return;
    }
    if (guideGift) commit((s) => markTutorialSeen(s, GUIDE.shopGift));
    const { amount, kind } = res;
    const two = kind === 'coins2v2';
    const cash = kind === 'cash'; // (26-11-2026, usuario) el regalo de la guía del nivel 5: DINERO
    const cur = (this.registry.get('menu.wheelGain') as { coins: number; xp: number; coins2v2?: number } | undefined) ?? { coins: 0, xp: 0 };
    if (!cash) this.registry.set('menu.wheelGain', { coins: cur.coins + (two ? 0 : amount), xp: cur.xp, coins2v2: (cur.coins2v2 ?? 0) + (two ? amount : 0) });
    if (this.shopGuide) this.shopGuideClear(); // se va el opaco del regalo
    this.build();
    this.freeArrow?.destroy();
    this.makeFreeArrow();
    this.giftReveal(kind, amount, () => {
      if (!this.shopGuide) return;
      this.guideBlock(); // (02-12-2026) del regalo al DEFENSIVO: bloqueado mientras baja
      this.time.delayedCall(250, () => this.shopGuideStep());
    });
  }

  /** Presentación del regalo (ui/giftReveal.ts, compartida con el regalo de un amigo en el menú). */
  private giftReveal(kind: GiftKindView, amount: number, onDone: () => void) {
    giftReveal(this, kind, amount, onDone);
  }

  /** Flecha GRATIS (fija, abajo a la derecha): baja deslizando hasta el REGALO GRATIS del final. */
  private makeFreeArrow() {
    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(W - 92, H - 70).setDepth(5000);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-72 + 3, -30 + 5, 144, 60, 30);
    g.fillStyle(0x1f8a3a, 1).fillRoundedRect(-72, -30, 144, 60, 30);
    g.fillStyle(0x3ccf5a, 1).fillRoundedRect(-72, -32, 144, 56, 28);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(-62, -28, 124, 18, 9);
    g.lineStyle(5, 0xffffff, 1).beginPath().moveTo(40, -10).lineTo(50, 2).lineTo(60, -10).strokePath();
    c.add(g);
    c.add(this.add.text(-14, -4, 'GRATIS', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 5 }).setOrigin(0.5));
    // punto rojo: hay regalo por recoger
    if (this.giftAvailable()) c.add(this.add.circle(64, -28, 9, 0xff4f5e).setStrokeStyle(3, 0xffffff));
    c.setSize(150, 66).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: c, y: c.y - 8, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    c.on('pointerdown', () => {
      if (this.modal.length) return;
      const from = { v: this.scrollY };
      this.tweens.add({ targets: from, v: this.maxScroll, duration: 650, ease: 'Cubic.easeInOut', onUpdate: () => this.setScroll(from.v) });
    });
    this.freeArrow = c;
    this.setScroll(this.scrollY);
  }

  /** Arrastrar o usar la rueda desplaza el contenido; la cabecera (volver, saldos) queda fija. */
  private setupScroll() {
    let down = false;
    let startX = 0;
    let startY = 0;
    let startScroll = 0;
    let carousel: (typeof this.carousels)[number] | undefined;
    let axis: 'h' | 'v' | null = null;
    const set = (v: number) => this.setScroll(v);
    const carouselAt = (p: Phaser.Input.Pointer) => this.carousels.find(({ bounds }) => bounds.contains(p.x, p.y + this.scrollY));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragMoved = false;
      down = p.y >= HEADER_H && !this.modal.length;
      startX = p.x;
      startY = p.y;
      startScroll = this.scrollY;
      axis = null;
      carousel = down ? carouselAt(p) : undefined;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!down || !p.isDown) return;
      const dx = p.x - startX;
      const dy = p.y - startY;
      if (axis === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) axis = carousel && Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (axis !== null) this.dragMoved = true;
      if (axis === 'v') set(startScroll - dy);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const dx = p.x - startX;
      const horizontal = axis !== 'v' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(p.y - startY);
      if (down && horizontal && carousel && this.carousels.includes(carousel)) carousel.step(dx < 0 ? 1 : -1);
      down = false;
    });
    this.input.on('pointerupoutside', () => (down = false));
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, dx: number, dy: number) => {
      if (this.modal.length) return;
      const target = carouselAt(p);
      if (target && Math.abs(dx) > Math.abs(dy)) {
        if (Math.abs(dx) >= 30) target.step(dx > 0 ? 1 : -1);
      } else set(this.scrollY + dy);
    });
  }

  /** Copia del fondo del estadio (con su velo) solo en la franja de la cabecera, por encima del contenido que se desplaza. */
  private headerCover(W: number) {
    const H = this.scale.height;
    if (this.textures.exists('pase-fondo')) {
      // (03-12-2026) la franja de la cabecera es una copia del fondo del pase (sin velo, como en el pase)
      const bg = this.add.image(W / 2, H / 2, 'pase-fondo').setScrollFactor(0).setDepth(10);
      const k = Math.max(W / bg.width, H / bg.height);
      bg.setScale(k);
      bg.setCrop(0, Math.max(0, bg.height / 2 - H / 2 / k), bg.width, HEADER_H / k);
      return;
    }
    if (this.textures.exists('menu-bg')) {
      const bg = this.add.image(W / 2, H / 2, 'menu-bg').setScrollFactor(0).setDepth(10);
      const k = Math.max(W / bg.width, H / bg.height);
      bg.setScale(k);
      bg.setCrop(0, Math.max(0, (bg.height * k) / 2 / k - H / 2 / k), bg.width, HEADER_H / k);
    } else this.add.rectangle(0, 0, W, HEADER_H, UI.navy).setOrigin(0).setDepth(10);
    this.add.rectangle(0, 0, W, HEADER_H, UI.navy, 0.55).setOrigin(0).setDepth(10);
  }

  /**
   * OFERTAS: el Pase de Batalla en una tarjeta dorada brillante (borde que late, franjas de luz y destellos), con el premio
   * mayor (MAI, personaje nuevo) a la izquierda y el precio del Pase Premium (dinero real) a la derecha. Tocarla abre el
   * Pase. Con el Premium ya comprado, ACTIVO en vez del precio.
   */
  private passOffer(x: number, y: number, w: number, h: number, active: boolean) {
    const c = this.add.container(0, 0);
    this.body.add(c);
    const r = 22;
    // halo dorado que late alrededor
    const halo = this.add.graphics();
    halo.lineStyle(12, 0xffd23f, 0.35).strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
    c.add(halo);
    this.tweens.add({ targets: halo, alpha: { from: 0.35, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // cuerpo dorado por capas (oscuro abajo, claro arriba) y franjas de brillo en diagonal
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 6, w, h, r);
    g.fillStyle(0x8a5a00, 1).fillRoundedRect(x, y, w, h, r);
    g.fillStyle(0xd99a12, 1).fillRoundedRect(x + 4, y + 4, w - 8, h - 8, r - 3);
    g.fillStyle(0xffc42e, 1).fillRoundedRect(x + 4, y + 4, w - 8, h * 0.62, { tl: r - 3, tr: r - 3, bl: 10, br: 10 });
    g.fillStyle(0xffe27a, 1).fillRoundedRect(x + 4, y + 4, w - 8, h * 0.26, { tl: r - 3, tr: r - 3, bl: 8, br: 8 });
    g.fillStyle(0xffffff, 0.12);
    for (const fx of [0.32, 0.5, 0.82]) {
      const sx = x + w * fx;
      g.fillPoints([{ x: sx, y: y + 4 }, { x: sx + 46, y: y + 4 }, { x: sx - 34, y: y + h - 4 }, { x: sx - 80, y: y + h - 4 }], true);
    }
    g.lineStyle(4, 0xfff1b8, 1).strokeRoundedRect(x, y, w, h, r);
    c.add(g);
    // brillo que recorre el borde: dos destellos opuestos que dan la vuelta a la tarjeta (con estela que se apaga)
    const edge = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    c.add(edge);
    const per = 2 * (w + h);
    /** punto del borde a la distancia `d` (desde la esquina superior izquierda, en sentido horario) */
    const at = (d: number) => {
      const t = ((d % per) + per) % per;
      if (t < w) return { px: x + t, py: y };
      if (t < w + h) return { px: x + w, py: y + (t - w) };
      if (t < 2 * w + h) return { px: x + w - (t - w - h), py: y + h };
      return { px: x, py: y + h - (t - 2 * w - h) };
    };
    const run = { d: 0 };
    const trail = 150;
    let lastEdge = 0;
    const edgeTw = this.tweens.add({
      targets: run,
      d: per,
      duration: 2600,
      repeat: -1,
      onUpdate: () => {
        if (!c.visible) return; // fuera de pantalla: no se redibuja
        if (this.time.now - lastEdge < 33) return; // 30 fps bastan para un destello (la mitad del trabajo)
        lastEdge = this.time.now;
        edge.clear();
        for (const off of [0, per / 2]) {
          for (let k = 0; k < 6; k++) {
            const a = at(run.d + off - (k * trail) / 6);
            const b = at(run.d + off - ((k + 1) * trail) / 6);
            const f = 1 - k / 6;
            edge.lineStyle(6 * f + 2, 0xffffff, 0.85 * f).lineBetween(a.px, a.py, b.px, b.py);
          }
          const head = at(run.d + off);
          edge.fillStyle(0xffffff, 1).fillCircle(head.px, head.py, 5);
        }
      },
    });
    this.cardTweens.push(edgeTw);
    c.once(Phaser.GameObjects.Events.DESTROY, () => edgeTw.remove());

    // premio mayor: el personaje del último nivel del Pase (JUN desde el 21-11-2026; antes MAI) a la izquierda, de pie sobre el borde de abajo, con resplandor detrás
    const heroSkin = passHeroSkin();
    const hero = passPortrait(heroSkin) ?? passPortrait('mai')!;
    const box = hero.box; // caja visible de su retrato (characters/passPortrait.ts), la misma de BattlePassScene
    const vh = h - 22;
    const vw = ((box.x1 - box.x0) / (box.y1 - box.y0)) * vh;
    const px = x + 16 + vw / 2;
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    glow.fillStyle(0xfff1b8, 0.3).fillEllipse(px, y + h * 0.5, vw * 1.25, vh * 0.95);
    c.add(glow);
    this.tweens.add({ targets: glow, alpha: { from: 0.5, to: 1 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (this.textures.exists(hero.key)) {
      const img = this.add.image(px, y + h - 6, hero.key);
      img.setOrigin((box.x0 + box.x1) / 2 / img.width, box.y1 / img.height);
      img.setScale(vh / (box.y1 - box.y0));
      c.add(img);
    }

    // textos y precio, centrados en la columna derecha
    const tx = (px + vw / 2 + 10 + x + w - 16) / 2;
    const colW = x + w - 16 - (px + vw / 2 + 10);
    const dark = '#5a3200';
    const title = this.add.text(tx, y + 50, 'PASE DE TEMPORADA', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: dark, strokeThickness: 7 }).setOrigin(0.5);
    fitText(title, colW);
    const season = this.add.text(tx, y + 88, BP_SEASON.name, { fontFamily: FONT, fontSize: '18px', color: dark }).setOrigin(0.5).setLetterSpacing(2);
    const prize = this.add.text(tx, y + 128, '¡CONSIGUE MÚLTIPLES RECOMPENSAS!', { fontFamily: FONT, fontSize: '16px', color: '#fff6d8', stroke: dark, strokeThickness: 4 }).setOrigin(0.5).setLetterSpacing(1);
    fitText(prize, colW);
    const who = this.add.text(tx, y + 160, `NUEVO PERSONAJE: ${heroSkin.toUpperCase()}`, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: dark, strokeThickness: 6 }).setOrigin(0.5);
    fitText(who, colW);
    c.add([title, season, prize, who]);
    const by = y + h - 62;
    if (active && !isDevMode()) c.add(this.pill(tx, by, 170, 'ACTIVO', 0x1f6b35, '#9fe8a0')); // (21-11-2026, usuario) en MODO DESARROLLO se ve el precio del Pase aunque esté activo
    else {
      const price = this.add.container(tx, by);
      const pb = this.add.graphics();
      pb.fillStyle(0x0a1638).fillRoundedRect(-104, -31, 208, 62, 18);
      pb.fillStyle(0x2fae4f).fillRoundedRect(-100, -27, 200, 54, 16);
      pb.fillStyle(0x5fe07a).fillRoundedRect(-100, -27, 200, 28, { tl: 16, tr: 16, bl: 6, br: 6 });
      price.add([pb, this.add.text(0, 0, BP_SEASON.premiumRealPrice, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5)]);
      c.add(price);
      this.tweens.add({ targets: price, scale: { from: 1, to: 1.06 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // destellos que titilan
    const spark: [number, number, number][] = [[0.06, 0.12, 9], [0.36, 0.2, 7], [0.95, 0.12, 8], [0.6, 0.86, 6], [0.97, 0.7, 7], [0.4, 0.62, 5]];
    spark.forEach(([fx, fy, sr], i) => {
      const st = this.add.star(x + w * fx, y + h * fy, 4, sr * 0.35, sr, 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
      c.add(st);
      this.tweens.add({ targets: st, alpha: { from: 0.1, to: 1 }, scale: { from: 0.5, to: 1.2 }, angle: 45, duration: 700 + i * 130, delay: i * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    if (active) this.ownedBorder(c, x, y, w, h, r);
    // toda la tarjeta abre el Pase de Batalla
    const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', this.tap(() => {
      if (!isUnlocked('pass', getPlayer().level)) return;
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('BattlePass'));
    }));
    c.add(hit);
  }

  private offerBackdrop(x: number, y: number, w: number, h: number, texture: string) {
    const c = this.add.container(0, 0);
    this.body.add(c);
    const pad = 8;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    const sh = this.add.graphics();
    sh.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 6, w, h, 14);
    sh.fillStyle(0x8a5a00, 1).fillRoundedRect(x, y, w, h, 14);
    c.add(sh);
    if (this.textures.exists(texture)) {
      // recorte "cover" centrado: la imagen llena la tarjeta sin deformarse
      const tex = this.textures.get(texture).getSourceImage() as { width: number; height: number };
      const k = Math.max(iw / tex.width, ih / tex.height);
      const cw = iw / k;
      const chh = ih / k;
      const cx = (tex.width - cw) / 2;
      const cy = (tex.height - chh) / 2;
      const img = this.add.image(x + pad - cx * k, y + pad - cy * k, texture).setOrigin(0, 0).setScale(k).setCrop(cx, cy, cw, chh);
      c.add(img);
    }
    // marco dorado (su borde grueso tapa las esquinas del recorte)
    const fr = this.add.graphics();
    fr.lineStyle(8, 0xffc42e, 1).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 6);
    fr.lineStyle(3, 0xfff1b8, 1).strokeRoundedRect(x, y, w, h, 14);
    c.add(fr);
    return c;
  }

  /** Vista previa y precio de los emotes legendarios en el panel derecho. */
  private emoteOffer(x: number, y: number, w: number, h: number, emotes: readonly LegendaryEmoteArt[]) {
    const c = this.offerBackdrop(x, y, w, h, 'oferta-emotes');
    const pad = 8;
    // panel derecho translúcido
    const pw = Math.min(250, w * 0.36);
    const pxl = x + w - pad - 10 - pw;
    const pt = y + pad + 10;
    const ph = h - pad * 2 - 20;
    const px = pxl + pw / 2;
    const pg = this.add.graphics();
    pg.fillStyle(0x0a1638, 0.62).fillRoundedRect(pxl, pt, pw, ph, 14);
    pg.lineStyle(2, 0xffffff, 0.35).strokeRoundedRect(pxl, pt, pw, ph, 14);
    c.add(pg);
    // lo que cambia (emote, nombre y precio) va en su propio contenedor: sale deslizándose y entra el siguiente
    const slide = this.add.container(0, 0);
    c.add(slide);
    const boxS = Math.min(144, pw - 70);
    const by0 = pt + 18 + boxS / 2;
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    glow.fillStyle(0xffd23f, 0.3).fillCircle(px, by0, boxS * 0.75);
    slide.add(glow);
    this.tweens.add({ targets: glow, alpha: { from: 0.4, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1030, 0.9).fillRoundedRect(px - boxS / 2, by0 - boxS / 2, boxS, boxS, 18);
    bg.lineStyle(5, 0xffc42e, 1).strokeRoundedRect(px - boxS / 2, by0 - boxS / 2, boxS, boxS, 18);
    slide.add(bg);
    const first = emotes[0];
    const sp = this.add.sprite(px, by0, first.key, EMOTE_ANIM[first.kind]?.still);
    slide.add(sp);
    // nombre en una barra dorada
    const ny = by0 + boxS / 2 + 28;
    const nb = this.add.graphics();
    nb.fillStyle(0x8a5a00, 1).fillRoundedRect(pxl + 20, ny - 20, pw - 40, 40, 12);
    nb.fillStyle(0xffc42e, 1).fillRoundedRect(pxl + 23, ny - 17, pw - 46, 34, 10);
    nb.fillStyle(0xffe27a, 1).fillRoundedRect(pxl + 23, ny - 17, pw - 46, 15, { tl: 10, tr: 10, bl: 3, br: 3 });
    slide.add(nb);
    const nameT = this.add.text(px, ny, '', { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#5a3200', strokeThickness: 5 }).setOrigin(0.5);
    const priceT = this.add.text(px, pt + ph - 26, '', { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
    slide.add([nameT, priceT]);
    // puntos: cuál de los emotes se ve
    const dots = this.add.graphics();
    c.add(dots);

    const names = { shades: 'LENTES', treasure: 'TESORO' };
    let idx = 0;
    const show = (i: number) => {
      idx = Phaser.Math.Wrap(i, 0, emotes.length);
      const { key, skin, kind } = emotes[idx];
      nameT.setText(`${names[kind]} · ${skin.toUpperCase()}`);
      fitText(nameT, pw - 56);
      priceT.setText(clpLabel(LEGENDARY_EMOTE_CLP));
      sp.anims.chain();
      sp.anims.stop();
      sp.setTexture(key, EMOTE_ANIM[kind]?.still);
      if (this.anims.exists(`${key}-intro`)) {
        sp.play(`${key}-intro`);
        if (this.anims.exists(`${key}-loop`)) sp.chain(`${key}-loop`);
      }
      sp.setDisplaySize(boxS - 12, boxS - 12);
      dots.clear();
      emotes.forEach((_, j) => {
        dots.fillStyle(j === idx ? 0xffc42e : 0xffffff, j === idx ? 1 : 0.4).fillCircle(px + (j - (emotes.length - 1) / 2) * 16, pt + ph - 6, 4);
      });
    };
    show(0);
    let busy = false;
    const go = (direction: number) => {
      if (busy || this.modal.length || this.scrollLock) return;
      busy = true;
      const off = pw * 0.2;
      this.tweens.add({
        targets: slide,
        x: -direction * off,
        alpha: 0,
        duration: 220,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          show(idx + direction);
          slide.x = direction * off;
          this.tweens.add({ targets: slide, x: 0, alpha: 1, duration: 280, ease: 'Cubic.easeOut', onComplete: () => (busy = false) });
        },
      });
    };
    if (emotes.length > 1) {
      const timer = this.time.addEvent({ delay: 3000, loop: true, callback: () => {
        if (c.visible && !this.input.activePointer.isDown) go(1);
      } });
      c.once(Phaser.GameObjects.Events.DESTROY, () => timer.remove());
      this.carousels.push({
        bounds: new Phaser.Geom.Rectangle(x, y, w, h),
        step: (direction) => {
          go(direction);
          timer.elapsed = 0;
        },
      });
    }

    // toda la tarjeta: el pago con dinero real llega con la pasarela
    const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', this.tap((p: Phaser.Input.Pointer) => {
      if (busy || Math.abs(p.upX - p.downX) > 10 || Math.abs(p.upY - p.downY) > 10) return;
      this.toast('El pago con dinero real (CLP) llega pronto');
    }));
    c.add(hit);
  }

  private styleOffer(x: number, y: number, w: number, h: number, items: readonly ShopOffer[]) {
    const c = this.offerBackdrop(x, y, w, h, 'oferta-efectos-pelota');
    const px = x + 18;
    const pw = Math.min(250, w * 0.36);
    const dots = this.add.graphics();
    const dotGap = Math.min(14, (pw - 24) / items.length);
    const firstDotX = px + (pw - (items.length - 1) * dotGap) / 2;
    c.add(dots);
    let card: Phaser.GameObjects.Container | undefined;
    let fade: Phaser.Tweens.Tween | undefined;
    const show = (direction: number) => {
      this.styleIndex = Phaser.Math.Wrap(this.styleIndex + direction, 0, items.length);
      fade?.remove();
      card?.destroy();
      card = this.styleCard(c, px, y + 18, pw, h - 78, items[this.styleIndex]);
      dots.clear();
      items.forEach((_, i) => {
        const active = i === this.styleIndex;
        dots.fillStyle(active ? GOLD : 0xffffff, active ? 1 : 0.45)
          .fillCircle(firstDotX + i * dotGap, y + h - 32, active ? 5 : 3.5);
      });
      if (direction) fade = this.tweens.add({ targets: card.setAlpha(0), alpha: 1, duration: 180 });
    };
    show(0);

    if (items.length > 1) {
      const timer = this.time.addEvent({ delay: 5000, loop: true, callback: () => {
        if (c.visible && !this.modal.length && !this.input.activePointer.isDown) show(1);
      } });
      c.once(Phaser.GameObjects.Events.DESTROY, () => timer.remove());
      const step = (direction: number) => {
        if (this.modal.length || this.scrollLock) return;
        show(direction);
        timer.elapsed = 0;
      };
      this.carousels.push({ bounds: new Phaser.Geom.Rectangle(x, y, w, h), step });
    }
  }

  /** Tarjeta de estilo: muestra de color, nombre y botón (precio / nivel / USAR / EN USO). */
  private styleCard(parent: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, it: ShopOffer) {
    const s = getPlayer();
    const id = it.id.split(':')[1] as StyleId;
    const has = owns(s, it.id);
    const lowLevel = s.level < it.minLevel;
    const c = this.add.container(0, 0);
    parent.add(c);
    c.add(this.card(x, y, w, h, { line: has ? NEON : it.id === 'style:gold' ? GOLD : 0x2c3d66, glow: it.id === 'style:gold' ? 0.3 : 0, rarity: it.rarity }));

    // vista previa: la pelota con la estela de ese estilo, en movimiento (así se verán tus golpes)
    const sx = x + w / 2;
    const deal = has ? undefined : it.discount?.percent;
    const sy = y + (deal ? 58 : 52);
    this.trailPreview(c, sx, sy, Math.min(w - 28, 150), id);
    if (deal) c.add(this.discountTag(x + w - 9, y + 8, deal));

    c.add(this.add.text(sx, y + 106, it.name.toUpperCase(), { fontFamily: FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5));
    const locked = !has && lowLevel;
    const perk = this.add.text(sx, y + 132, locked ? `NIVEL ${it.minLevel}` : styleLook(id).perk.toUpperCase(), { fontFamily: FONT, fontSize: '14px', color: locked ? '#ff9aa3' : '#9fb4e0', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5).setLetterSpacing(1);
    c.add(perk);
    if (has) this.ownedBorder(c, x, y, w, h);

    // botón inferior (dinero del juego) y, debajo, el precio en dinero real
    const by = y + h - 56;
    const bw = w - 24;
    // (16-11-2026) el botón de abajo es VER (EN ACCIÓN): dentro se compra (dinero virtual / real) o se usa. Lo legendario no se muestra: botones de siempre
    // (21-11-2026) lo que ya es tuyo también se VE (dentro se usa): ya no hay botón USAR en la tarjeta
    const canView = has || (!isTopRarity(it.rarity) && it.available);
    if (canView) {
      c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), has, isTopRarity(it.rarity)));
    } else if (!has && !it.available) {
      // sin rareza decidida: se ve el efecto pero aún no se vende
      c.add(this.pill(sx, by, bw, 'PRÓXIMAMENTE', 0x24365f, '#9fb4e0'));
    } else c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios (dinero / dinero real) en el diálogo
    return c;
  }

  private powerCard(x: number, y: number, w: number, h: number, it: ShopOffer, slot: number) {
    const c = this.add.container(x + w / 2, y);
    this.body.add(c);
    // Cada uno de los tres espacios concede EXP una vez por cuenta, incluso si cambia la oferta.
    const revealId = `shop-ulti-reveal-${slot}`;
    const showFront = () => this.powerCardFront(c, -w / 2, 0, w, h, it);
    if (getPlayer().tutorial?.includes(revealId)) {
      showFront();
      return;
    }

    const back = this.add.container(0, 0);
    c.add(back);
    // (07-12-2026, usuario) REVERSO rehecho: fondo en degradado morado con rayas diagonales y marco interior con esquinas doradas,
    // emblema central (rayos que giran, orbe de energía con un ? dorado y chispas que orbitan) y "¡REVELAR!" en una píldora
    const r = 20;
    back.add(this.add.image(0, h / 2, this.ultiBackTex(w, h)).setDisplaySize(w, h));
    const sheen = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    back.add(sheen);
    const shineState = { x: -w / 2 - 58 };
    const backShape = roundedPoly(-w / 2, 0, w, h, r); // (02-12-2026, usuario) el destello no sale de la carta
    const shine = this.tweens.add({
      targets: shineState,
      x: w / 2 + 58,
      duration: 1250,
      delay: 300 + slot * 260,
      repeat: -1,
      repeatDelay: 1450,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!sheen.active) return;
        sheen.clear();
        const pts = clipConvex([
          { x: shineState.x - 22, y: h }, { x: shineState.x + 12, y: h },
          { x: shineState.x + 70, y: 0 }, { x: shineState.x + 36, y: 0 },
        ], backShape);
        if (pts.length >= 3) sheen.fillStyle(0xe8d8ff, 0.22).fillPoints(pts, true);
      },
    });
    const loops: Phaser.Tweens.Tween[] = [shine];
    // emblema: rayos, orbe y ?
    const cy = h * 0.46;
    const R = Math.min(w * 0.33, h * 0.2);
    const rayR = Math.min(R * 2, w / 2 - 6, cy - 6, h - cy - 6); // (usuario) los rayos giran: nunca pasan del borde de la carta
    // (14-12-2026, usuario: "las partes lejanas al centro se desvanecen muy de golpe") cada rayo en tramos que pierden opacidad hacia afuera
    // (sin borde duro al final); horneado a textura una vez por tamaño (ui/bakeGfx.ts: un Graphics que gira se re-triangula en cada cuadro)
    const RAY_STEPS = 16;
    const rr = Math.round(rayR);
    const rays = bakedImage(this, `ulti-back-rays-${rr}`, rr * 2 + 4, rr * 2 + 4, (g) => {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        for (let k = 0; k < RAY_STEPS; k++) {
          const f = 1 - k / RAY_STEPS; // 1 en el centro, ~0 en la punta
          g.fillStyle(i % 2 ? 0xb98cff : 0xffd36a, 0.2 * f * f * f).beginPath().arc(0, 0, (rr * (k + 1)) / RAY_STEPS, ang, ang + Math.PI / 14, false)
            .arc(0, 0, (rr * k) / RAY_STEPS, ang + Math.PI / 14, ang, true).closePath().fillPath();
        }
      }
    }).setY(cy).setBlendMode(Phaser.BlendModes.ADD);
    loops.push(this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 }));
    const orb = this.add.graphics({ y: cy });
    orb.fillStyle(0x000000, 0.35).fillCircle(2, 4, R);
    orb.fillStyle(0x2a1260, 1).fillCircle(0, 0, R);
    orb.fillStyle(0x6a3fd0, 0.85).fillCircle(0, 0, R * 0.86);
    orb.fillStyle(0x9a6cff, 0.55).fillCircle(-R * 0.14, -R * 0.18, R * 0.6);
    orb.fillStyle(0xffffff, 0.35).fillEllipse(-R * 0.32, -R * 0.45, R * 0.5, R * 0.26);
    orb.lineStyle(3, 0xffd36a, 1).strokeCircle(0, 0, R);
    orb.lineStyle(1.5, 0xfff1c2, 0.7).strokeCircle(0, 0, R * 0.86);
    const glow = this.add.circle(0, cy, R * 1.25, 0x9a6cff, 0.28).setBlendMode(Phaser.BlendModes.ADD);
    loops.push(this.tweens.add({ targets: glow, scale: { from: 0.92, to: 1.12 }, alpha: { from: 0.18, to: 0.4 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    const question = this.add.text(0, cy + 2, '?', { fontFamily: FONT, fontSize: `${Math.round(R * 1.35)}px`, color: '#ffe066', stroke: '#3a1a00', strokeThickness: 8 }).setOrigin(0.5);
    question.setShadow(0, 4, '#1a0838', 0, true, true);
    loops.push(this.tweens.add({ targets: question, scale: { from: 0.92, to: 1.1 }, angle: { from: -6, to: 6 }, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    // chispas que orbitan el orbe
    const orbit = this.add.container(0, cy);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      orbit.add(this.add.star(Math.cos(ang) * R * 1.22, Math.sin(ang) * R * 0.5, 4, 2.5, 7, i ? 0xffffff : 0xffd36a, 1).setBlendMode(Phaser.BlendModes.ADD));
    }
    loops.push(this.tweens.add({ targets: orbit, angle: 360, duration: 3200, repeat: -1 }));
    // píldora de abajo
    const pillW = Math.min(w - 22, 164);
    const pillY = h * 0.79;
    const pill = this.add.container(0, pillY);
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.35).fillRoundedRect(-pillW / 2 + 2, -15, pillW, 32, 16);
    pg.fillGradientStyle(0xffd36a, 0xffd36a, 0xd38a1a, 0xd38a1a, 1).fillRoundedRect(-pillW / 2, -17, pillW, 32, 16);
    pg.fillStyle(0xffffff, 0.25).fillRoundedRect(-pillW / 2 + 5, -14, pillW - 10, 10, 5);
    const pt = this.add.text(0, -1, '¡REVELAR!', { fontFamily: FONT, fontSize: '18px', color: '#3a1a00' }).setOrigin(0.5).setLetterSpacing(1);
    if (pt.width > pillW - 14) pt.setScale((pillW - 14) / pt.width);
    pill.add([pg, pt]);
    loops.push(this.tweens.add({ targets: pill, scale: { from: 1, to: 1.06 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    this.cardTweens.push(...loops);
    back.once(Phaser.GameObjects.Events.DESTROY, () => loops.forEach((t) => t.remove()));
    back.add([glow, rays, orb, orbit, question, pill]);
    const hit = this.add.zone(0, h / 2, w, h).setInteractive({ useHandCursor: true });
    back.add(hit);
    hit.on('pointerup', this.tap(() => {
      // (cambio 832) por net/gameOps.ts: 1 de EXP por espacio, una vez por cuenta (lo revisa el servidor)
      const reward = playOp('tienda.revelar', [slot]);
      if (!reward.ok) return;
      hit.disableInteractive();
      this.revealUltiCard(c, back, w, h, it, showFront, (reward.out as { gained: number }).gained);
    }));
  }

  /**
   * (07-12-2026, usuario) DESBLOQUEO al tocar el reverso: la carta tiembla y se carga de luz (el ? crece, chispas que se juntan en el orbe),
   * luego GIRA (se cierra con un destello blanco) y abre por la cara con un estallido del color de su rareza (rayos, aro y chispas) y un rebote.
   */
  private revealUltiCard(c: Phaser.GameObjects.Container, back: Phaser.GameObjects.Container, w: number, h: number, it: ShopOffer, showFront: () => void, gained: number) {
    const col = isTopRarity(it.rarity) ? 0xffd23f : it.rarity === 'epica' ? 0xc06bff : it.rarity === 'especial' ? 0x4fb2ff : 0xd8e6ff;
    const cy = h * 0.46;
    // La card con "?" solo debe reproducir el sonido de desbloqueo al terminar la revelación.
    // El sonido genérico del poder aquí duplicaba esa celebración.
    // 1) carga: temblor y chispas que van al centro
    const x0 = c.x;
    this.tweens.add({ targets: c, x: { from: x0 - 4, to: x0 + 4 }, duration: 45, yoyo: true, repeat: 4, onComplete: () => c.setX(x0) });
    const charge = this.add.circle(0, cy, 20, 0xffffff, 0.7).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
    back.add(charge);
    this.tweens.add({ targets: charge, scale: 3.2, alpha: 1, duration: 380, ease: 'Quad.easeIn' });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.FloatBetween(w * 0.35, w * 0.7);
      const sp = this.add.star(Math.cos(a) * d, cy + Math.sin(a) * d, 4, 2, 6, i % 2 ? col : 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);
      back.add(sp);
      this.tweens.add({ targets: sp, x: 0, y: cy, scale: 0.3, duration: Phaser.Math.Between(240, 380), ease: 'Quad.easeIn', onComplete: () => sp.destroy() });
    }
    // 2) giro: se cierra en blanco
    this.time.delayedCall(400, () => {
      if (!c.active) return;
      const white = this.add.graphics();
      white.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, 0, w, h, 20);
      white.setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      c.add(white);
      this.tweens.add({ targets: white, alpha: 0.9, duration: 160 });
      this.tweens.add({ targets: c, scaleX: 0, scaleY: 1.06, duration: 170, ease: 'Sine.easeIn', onComplete: () => {
        back.destroy();
        white.destroy();
        showFront();
        // 3) abre por la cara: estallido del color de la rareza
        const burst = this.add.container(0, cy);
        const rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          rays.fillStyle(i % 2 ? col : 0xffffff, 0.4).slice(0, 0, w * 0.9, a, a + Math.PI / 16, false).fillPath();
        }
        const ring = this.add.circle(0, 0, 24, 0xffffff, 0).setStrokeStyle(6, col, 1).setBlendMode(Phaser.BlendModes.ADD);
        const flash = this.add.circle(0, 0, w * 0.4, 0xffffff, 0.85).setBlendMode(Phaser.BlendModes.ADD);
        burst.add([rays, ring, flash]);
        c.add(burst);
        this.tweens.add({ targets: rays, angle: 60, alpha: 0, duration: 650, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 520, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: flash, scale: 1.6, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => this.time.delayedCall(400, () => burst.destroy()) });
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Phaser.Math.FloatBetween(w * 0.35, w * 0.85);
          const sp = this.add.star(0, cy, 4, 2.5, 8, i % 3 ? col : 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);
          c.add(sp);
          this.tweens.add({ targets: sp, x: Math.cos(a) * d, y: cy + Math.sin(a) * d, angle: 180, alpha: 0, scale: 0.4, duration: Phaser.Math.Between(420, 700), ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
        }
        sfx(this, 'equipar', 0.7); // (14-12-2026, usuario) sin el sonido de impacto de la ULTI (ulti-legendaria-1) al dar vuelta la carta: suena igual que las demás
        if (gained) {
          sfx(this, 'exp-simple');
          this.flyUltiXp(c.x, c.y + this.body.y + h * 0.42);
        }
        this.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.easeOut', easeParams: [2.2] });
      } });
    });
  }

  /** (07-12-2026) fondo del reverso de la ULTI: degradado morado, rayas diagonales y marco interior con esquinas doradas (un canvas por tamaño). */
  private ultiBackTex(w: number, h: number, gray = false) {
    const key = `ulti-back${gray ? '-gray' : ''}-${Math.round(w)}x${Math.round(h)}`;
    if (this.textures.exists(key)) return key;
    const W = Math.round(w);
    const H = Math.round(h);
    const tex = this.textures.createCanvas(key, W, H);
    if (!tex) return key;
    const ctx = tex.getContext();
    const r = 20;
    const round = (x: number, y: number, ww: number, hh: number, rr: number) => {
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + ww, y, x + ww, y + hh, rr);
      ctx.arcTo(x + ww, y + hh, x, y + hh, rr);
      ctx.arcTo(x, y + hh, x, y, rr);
      ctx.arcTo(x, y, x + ww, y, rr);
      ctx.closePath();
    };
    round(0, 0, W, H, r);
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, gray ? '#7a7f8b' : '#6a3fd0');
    g.addColorStop(0.45, gray ? '#444853' : '#2e1670');
    g.addColorStop(1, gray ? '#1a1c22' : '#0d0628');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // rayas diagonales muy suaves
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#ffffff';
    for (let x = -H; x < W + H; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 9, 0);
      ctx.lineTo(x + 9 - H * 0.55, H);
      ctx.lineTo(x - H * 0.55, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // luz arriba al centro
    const glow = ctx.createRadialGradient(W / 2, H * 0.4, 6, W / 2, H * 0.4, W * 0.75);
    glow.addColorStop(0, gray ? 'rgba(200,205,215,0.35)' : 'rgba(190,150,255,0.45)');
    glow.addColorStop(1, gray ? 'rgba(200,205,215,0)' : 'rgba(190,150,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // marco interior y esquinas doradas
    ctx.lineWidth = 2;
    ctx.strokeStyle = gray ? 'rgba(190,195,206,0.5)' : 'rgba(255,211,106,0.55)';
    round(7, 7, W - 14, H - 14, r - 6);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = gray ? '#b4b9c6' : '#ffd36a';
    const L = 16;
    for (const [cx, cy, sx, sy] of [[10, 10, 1, 1], [W - 10, 10, -1, 1], [10, H - 10, 1, -1], [W - 10, H - 10, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * L);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * L, cy);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = gray ? 'rgba(160,166,180,0.85)' : 'rgba(190,160,255,0.85)';
    round(1.5, 1.5, W - 3, H - 3, r);
    ctx.stroke();
    tex.refresh();
    return key;
  }

  /** Recompensa de revelar una ULTI: la EXP llega al botón VOLVER, como si fuera a la cuenta del menú. */
  private flyUltiXp(fromX: number, fromY: number) {
    const target = { x: 54, y: 64 };
    const g = this.add.graphics();
    drawXpIcon(g, 17);
    const label = this.add.text(26, 0, '+1 EXP', { fontFamily: FONT, fontSize: '20px', color: '#8de8ff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0, 0.5);
    const reward = this.add.container(fromX, fromY, [g, label]).setDepth(30).setScale(0.72).setAlpha(0);
    this.tweens.add({ targets: reward, alpha: 1, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: reward,
      x: target.x,
      y: target.y,
      scale: 0.45,
      delay: 170,
      duration: 650,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        const glow = this.add.circle(target.x, target.y, 10, 0x7fe3ff, 0.8).setDepth(29).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: glow, scale: 3.2, alpha: 0, duration: 260, onComplete: () => glow.destroy() });
        reward.destroy();
      },
    });
  }

  private discountTag(right: number, top: number, discount: number) {
    const tag = this.add.container(right, top);
    const edge = [{ x: -64, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 25 }, { x: -64, y: 25 }, { x: -73, y: 12.5 }];
    const g = this.add.graphics();
    g.fillStyle(0x171333, 0.66).fillPoints(edge.map(({ x, y }) => ({ x, y: y + 3 })), true);
    g.fillStyle(0x83f5d2, 1).fillPoints(edge, true);
    g.lineStyle(1.5, 0xe6fff6, 1).strokePoints(edge, true, true);
    g.fillStyle(0x1b705f, 1).fillCircle(-63, 12.5, 2);
    tag.add([g, this.add.text(-30, 12.5, `−${discount}%`, { fontFamily: FONT, fontSize: '18px', color: '#0c2730' }).setOrigin(0.5)]);
    return tag;
  }

  /**
   * (13-12-2026, usuario) Tarjeta ANCHA de la ULTI APOCALIPSIS: se ve TODOS los días (roja y negra, el meteorito a la izquierda). Su día de
   * la semana (shopRotation.isApocalipsisDay) dice SOLO HOY y se compra; los demás, cuántos días faltan. Ya comprada: COMPRADO.
   * offer = la oferta de hoy (solo su día). false si no hay ítem APOCALIPSIS a la venta.
   */
  private apocalipsisCard(x: number, y: number, w: number, h: number, offer: ShopOffer | undefined, now: number): boolean {
    const item = offer ?? SHOP_ITEMS.find((i) => i.kind === 'inferno' && i.available && i.rarity === 'apocalipsis');
    if (!item) return false;
    // (14-12-2026, usuario) PRODUCCIÓN: la tarjeta solo sale cuando falta UN día para su día de venta (LLEGA MAÑANA) y ese día (SOLO HOY).
    // Modo tutorial (desarrollo apagado, sin producción): todos los días, como antes. Modo desarrollo: siempre, para comprarla.
    if (PRODUCTION && !isDevMode() && apocalipsisInDays(now) > 1) return false;
    const s = getPlayer();
    const has = owns(s, item.id);
    const power = item.id.split(':')[1] as InfernoPower;
    const def = infernoPowerDef(power);
    const c = this.add.container(0, 0);
    this.body.add(c);
    this.ultiCardBg(c, x, y, w, h, 'apoc');
    const mx = x + 112;
    const meteor = addMeteorPreview(this, mx, y + h * 0.56, 180);
    c.add(meteor ?? addBallPreview(this, mx, y + h / 2, power, 150, 150, true, def.color));
    const tx = x + 220;
    const tw = w - 220 - 18;
    const badgeW = 178;
    const badgeH = 27;
    const badge = this.add.graphics();
    badge.fillStyle(0x090000, 0.96).fillRoundedRect(tx, y + 10, badgeW, badgeH, badgeH / 2);
    badge.lineStyle(2, 0xff3a20, 1).strokeRoundedRect(tx, y + 10, badgeW, badgeH, badgeH / 2);
    c.add(badge);
    c.add(this.add.text(tx + badgeW / 2, y + 23.5, RARITY_LABEL.apocalipsis, { fontFamily: FONT, fontSize: '14px', color: '#ff795b', stroke: '#1a0000', strokeThickness: 3 }).setOrigin(0.5).setLetterSpacing(3));
    const name = this.add.text(tx, y + 44, def.name, { fontFamily: FONT, fontSize: '34px', color: def.css, stroke: '#1a0000', strokeThickness: 6 }).setLetterSpacing(2);
    fitText(name, tw);
    c.add(name);
    // (14-12-2026, usuario) el descriptor en UNA fila (antes la descripción completa, en dos): "Destruye la cancha de tu rival"
    const apocDesc = this.add.text(tx, y + 88, shopBlurb('inferno', power, def.desc), { fontFamily: FONT, fontSize: '16px', color: '#ffd2c2' });
    fitText(apocDesc, tw);
    c.add(apocDesc);
    const today = !!offer;
    const by = y + h - 40;
    const bw = Math.min(tw, 250);
    const bx = tx + bw / 2;
    if (has && !isDevMode()) {
      this.ownedBorder(c, x, y, w, h);
      c.add(this.pill(bx, by, bw, 'COMPRADO', 0x3a0a06, '#ffd2c2'));
    } else if (today || isDevMode()) {
      if (today && !has) c.add(this.add.text(x + w - 16, y + 14, 'SOLO HOY', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#3a0000', strokeThickness: 4, backgroundColor: '#c8100a', padding: { x: 10, y: 3 } }).setOrigin(1, 0).setLetterSpacing(2));
      c.add(this.apocalipsisPreviewButton(bx, by, bw, () => this.openPreviewOf('inferno', power, item)));
    } else {
      const d = apocalipsisInDays(now);
      c.add(this.pill(bx, by, bw, d <= 1 ? 'LLEGA MAÑANA' : `LLEGA EN ${d} DÍAS`, 0x3a0a06, '#ffb08a'));
    }
    // El meteorito sobresale de la tarjeta y se dibuja por encima de su marco y de los destellos del borde.
    if (meteor) c.bringToTop(meteor);
    return true;
  }

  /** Cara de la ULTI con su bola animada, descripción y acceso a la vista previa o la compra. */
  private powerCardFront(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, it: ShopOffer) {
    const s = getPlayer();
    const power = it.id.split(':')[1] as InfernoPower;
    const def = infernoPowerDef(power);
    const has = owns(s, it.id);
    const apoc = it.rarity === 'apocalipsis'; // (13-12-2026, usuario) APOCALIPSIS: card ROJA y NEGRA, más que la legendaria
    const legend = isTopRarity(it.rarity) || apoc; // (21-11-2026, usuario) la card de una ULTI LEGENDARIA es DORADA y brillante (no morada)
    this.ultiCardBg(c, x, y, w, h, apoc ? 'apoc' : legend);
    const sx = x + w / 2;
    const deal = has ? undefined : it.discount?.percent;
    // su bola animada (y su rastro detrás, si lo trae: tulipán). APOCALIPSIS: el meteorito (su roca y su fuego) que late
    const meteor = apoc ? addMeteorPreview(this, sx, y + 92, 118) : null;
    c.add(meteor ?? addBallPreview(this, sx, y + (deal ? 87 : 78), power, w - 12, deal ? 96 : 112, true, def.color));
    // APOCALIPSIS solo se vende un día por semana: se avisa en la card
    if (apoc && !has) {
      const tag = this.add.text(sx, y + 14, 'SOLO HOY', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#3a0000', strokeThickness: 4, backgroundColor: '#c8100a', padding: { x: 8, y: 2 } }).setOrigin(0.5, 0).setLetterSpacing(2);
      c.add(tag);
    }
    if (deal) c.add(this.discountTag(x + w - 9, y + 8, deal));
    c.add(this.add.text(sx, y + 150, def.name, { fontFamily: FONT, fontSize: '24px', color: def.css, stroke: '#1a0640', strokeThickness: 5 }).setOrigin(0.5));
    const desc = this.add.text(sx, y + 178, shopBlurb('inferno', power, def.desc), { fontFamily: FONT, fontSize: '13px', color: apoc ? '#ffd2c2' : legend ? '#fff3cf' : '#e2d3ff', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0);
    c.add(desc);
    // (16-12-2026, usuario) las cards de ULTI (ya reveladas) van sin el borde verde de "ya la tienes": el botón COMPRADO ya lo dice
    const by = y + h - 64;
    const bw = w - 24;
    // (21-11-2026) el botón de abajo es VER (EN ACCIÓN): dentro se compra o se usa. Lo legendario que no tienes: botones de siempre
    // (17-11-2026) excepción: la ULTI LEGENDARIA BOLA DE ENERGÍA SÍ se VE (su demostración con las 4 máquinas, fx/powerDemo.ts)
    // (13-12-2026) APOCALIPSIS no tiene demostración: botón de compra (dorado, como lo legendario)
    const canView = !apoc && (has || !isTopRarity(it.rarity) || LEGEND_VIEWABLE.has(it.id));
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), has, isTopRarity(it.rarity)));
    else c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios en el diálogo
    if (apoc && meteor) c.bringToTop(meteor);
  }

  /** Tarjeta de un poder del ESPECIAL (SMASH): su botón con el color del poder, nombre, descripción y botón (precio / USAR / EN USO). */
  private smashCard(x: number, y: number, w: number, h: number, id: SmashPower, it?: ShopItem) {
    const s = getPlayer();
    const def = smashPowerDef(id);
    const has = smashOwned(s.owned, id);
        const c = this.add.container(0, 0);
    this.body.add(c);
    c.add(this.card(x, y, w, h, { line: has ? def.color : 0x2c3d66, glow: has ? 0.3 : 0.1, rarity: it?.rarity }));
    const sx = x + w / 2;
    const key = BUTTON_ART.smash.key;
    if (this.textures.exists(key)) c.add(this.add.image(sx, y + 66, elementTexture(this, key, id) ?? key).setDisplaySize(84, 84));
    else {
      const ic = this.add.graphics({ x: sx, y: y + 66 });
      drawDisc(ic, 38, def.color, 0x1b3a6b);
      c.add(ic);
    }
    c.add(this.add.text(sx, y + 128, def.name, { fontFamily: FONT, fontSize: '24px', color: def.css }).setOrigin(0.5));
    c.add(this.add.text(sx, y + 154, has && !it ? 'INCLUIDO' : shopBlurb('smash', id, def.desc), { fontFamily: FONT, fontSize: '13px', color: '#9fb4e0', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0));
    if (has && it) this.ownedBorder(c, x, y, w, h);
    const by = y + h - 64;
    const bw = w - 24;
    const canView = has || (!!it && (!isTopRarity(it.rarity) || LEGEND_VIEWABLE.has(it.id)));
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreviewOf('smash', id, it), has, isTopRarity(it?.rarity)));
    else if (it) c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios en el diálogo
  }

  /**
   * Tarjeta de un ESTILO DE ZONA (domain/zoneSkins.ts): un rostro con su aura y el rayo de los ojos, nombre y botón. La Eléctrica es de todos (USAR /
   * EN USO); la de FUEGO (épica) se VE en acción y se compra dentro; la SOMBRA (legendaria) no se muestra: precio en CLP / USAR / EN USO.
   */
  /**
   * (18-11-2026) icon-zona (silueta negra con el rayo MORADO en los ojos) recoloreado para un estilo: los píxeles de color (el rayo y su
   * brillo) pasan al color del estilo (su `col`, con el núcleo hacia `hot`), con la misma luz; la silueta negra y el blanco no cambian. Se
   * genera una vez por estilo (textura `icon-zona-<id>`). null si la imagen no cargó.
   */
  private zoneIconTex(zid: ZoneSkinId): string | null {
    if (!this.textures.exists('icon-zona')) return null;
    const key = `icon-zona-${zid}`;
    if (this.textures.exists(key)) return key;
    const src = this.textures.get('icon-zona').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const cw = src.width;
    const ch = src.height;
    const ct = this.textures.createCanvas(key, cw, ch);
    if (!ct) return 'icon-zona';
    const ctx = ct.getContext();
    ctx.drawImage(src, 0, 0);
    const def = ZONE_SKINS[zid];
    // la Sombra ya es morada: la imagen tal cual
    if (zid !== 'shadow') {
      const id = ctx.getImageData(0, 0, cw, ch);
      const d = id.data;
      const c1 = [(def.col >> 16) & 255, (def.col >> 8) & 255, def.col & 255];
      const c2 = [(def.hot >> 16) & 255, (def.hot >> 8) & 255, def.hot & 255];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        if (mx < 40 || mx - mn < 40) continue; // negro / gris / blanco: igual
        const L = mx / 255;
        const wht = mn / mx; // núcleo blanquecino → hacia `hot`
        for (let k = 0; k < 3; k++) d[i + k] = Math.round((c1[k] + (c2[k] - c1[k]) * wht) * L);
      }
      ctx.putImageData(id, 0, 0);
    }
    ct.refresh();
    return key;
  }

  private zoneCard(x: number, y: number, w: number, h: number, zid: ZoneSkinId, it?: ShopOffer) {
    const s = getPlayer();
    const def = ZONE_SKINS[zid];
    const has = zoneSkinOwned(s, zid);
        const c = this.add.container(0, 0);
    this.body.add(c);
    c.add(this.card(x, y, w, h, { line: has ? def.col : 0x2c3d66, glow: has ? 0.3 : 0.1, rarity: it?.rarity }));
    const sx = x + w / 2;
    const deal = has ? undefined : it?.discount?.percent;
    const iconY = y + (deal ? 85 : 70);
    // dibujo: cabeza con el aura del color de la zona y el rayo de los ojos (la Sombra, con humo negro)
    const ic = this.add.graphics({ x: sx, y: iconY });
    if (def.smoke) for (let k = 0; k < 7; k++) ic.fillStyle(k % 2 ? 0x1a0c2e : 0x0a0612, 0.7).fillCircle(Math.cos(k * 0.9) * 30, Math.sin(k * 1.3) * 22 + 6, 14 + (k % 3) * 3);
    // el aura solo en los estilos que se venden (la Zona por defecto es solo el rayo de los ojos)
    if (!def.noAura) {
      ic.fillStyle(def.col, 0.18).fillCircle(0, 0, 48);
      ic.fillStyle(def.col, 0.3).fillCircle(0, 0, 38);
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k - 2.5) * 0.42;
        ic.lineStyle(4, k % 2 ? def.hot : def.col, 0.9).lineBetween(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * 46, Math.sin(a) * 46);
      }
    }
    // (18-11-2026, usuario) la cabeza es la imagen de la ZONA de PERSONALIZAR (icon-zona) con el rayo de los ojos del color de este estilo
    const tex = this.zoneIconTex(zid);
    if (tex) {
      c.add(ic);
      const img = this.add.image(sx, iconY, tex);
      const size = deal ? 96 : 112;
      c.add(img.setScale(size / Math.max(img.width, img.height)));
    } else {
      ic.fillStyle(0x0a1638, 1).fillCircle(0, 4, 26);
      ic.fillStyle(0x16244a, 1).fillCircle(0, 4, 22);
      ic.lineStyle(9, def.col, 0.45).lineBetween(-8, 0, -46, -10);
      ic.lineStyle(3.5, def.hot, 1).lineBetween(-8, 0, -46, -10);
      ic.fillStyle(def.hot, 1).fillCircle(-8, 0, 4.5).fillCircle(8, 0, 4.5);
      c.add(ic);
    }
    if (deal) c.add(this.discountTag(x + w - 9, y + 8, deal));
    c.add(this.add.text(sx, y + 140, def.name.toUpperCase(), { fontFamily: FONT, fontSize: '24px', color: '#' + def.hot.toString(16).padStart(6, '0') }).setOrigin(0.5));
    c.add(this.add.text(sx, y + 164, has && !it ? 'INCLUIDO' : shopBlurb('zone', zid, def.desc), { fontFamily: FONT, fontSize: '13px', color: '#9fb4e0', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0));
    if (has && it) this.ownedBorder(c, x, y, w, h);
    const by = y + h - 64;
    const bw = w - 24;
    // (21-11-2026) lo que ya es tuyo también se VE (dentro se usa): sin botón USAR en la tarjeta
    const canView = has || (!!it && !isTopRarity(it.rarity));
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreviewOf('zone', zid, it), has, isTopRarity(it?.rarity)));
    else if (it) c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios en el diálogo
  }

  /**
   * Carta de MASCOTA siempre misteriosa (no se voltea ni lleva a ningún lado). (11-12-2026, usuario) Mismo diseño que el reverso de las cartas de ULTI
   * (fondo con marco, orbe con "?" y píldora de abajo), pero GRIS mientras esté bloqueada (sin Liga Plata): la píldora dice DESBLOQUEAR LIGA PLATA.
   */
  private petCard(x: number, y: number, w: number, h: number, id: MascotaId | 'morita', unlocked: boolean) {
    const c = this.add.container(0, 0);
    this.body.add(c);
    const cx = x + w / 2;
    const cy = y + h * 0.4;
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, w, h, 20);
    c.add(shadow);
    c.add(this.add.image(x, y, this.ultiBackTex(w, h, !unlocked)).setOrigin(0).setDisplaySize(w, h));
    const accent = unlocked && id !== 'morita' ? petArt(id).trail : 0x9aa0ad;
    // emblema: orbe con "?" (el de las ULTI; gris si está bloqueada)
    const R = Math.min(w * 0.2, h * 0.2);
    const orb = this.add.graphics({ x: cx, y: cy });
    orb.fillStyle(0x000000, 0.35).fillCircle(2, 4, R);
    orb.fillStyle(unlocked ? 0x2a1260 : 0x2c3038, 1).fillCircle(0, 0, R);
    orb.fillStyle(unlocked ? 0x6a3fd0 : 0x6b707c, 0.85).fillCircle(0, 0, R * 0.86);
    orb.fillStyle(unlocked ? 0x9a6cff : 0x9aa0ad, 0.55).fillCircle(-R * 0.14, -R * 0.18, R * 0.6);
    orb.fillStyle(0xffffff, 0.3).fillEllipse(-R * 0.32, -R * 0.45, R * 0.5, R * 0.26);
    orb.lineStyle(3, unlocked ? 0xffd36a : accent, 1).strokeCircle(0, 0, R);
    const question = this.add.text(cx, cy + 2, '?', { fontFamily: FONT, fontSize: `${Math.round(R * 1.35)}px`, color: unlocked ? '#ffe066' : '#c3c7d0', stroke: unlocked ? '#3a1a00' : '#23262d', strokeThickness: 8 }).setOrigin(0.5);
    question.setShadow(0, 4, unlocked ? '#1a0838' : '#14161a', 0, true, true);
    if (unlocked) this.cardTweens.push(this.tweens.add({ targets: question, scale: { from: 0.94, to: 1.08 }, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    c.add([orb, question]);
    // píldora de abajo (no es un botón: la carta no hace nada al tocarla)
    const pillW = w - 40;
    const pillY = y + h * 0.79;
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.35).fillRoundedRect(cx - pillW / 2 + 2, pillY - 15, pillW, 32, 16);
    if (unlocked) pg.fillGradientStyle(0xffd36a, 0xffd36a, 0xd38a1a, 0xd38a1a, 1).fillRoundedRect(cx - pillW / 2, pillY - 17, pillW, 32, 16);
    else pg.fillStyle(0x5d626d, 1).fillRoundedRect(cx - pillW / 2, pillY - 17, pillW, 32, 16);
    pg.fillStyle(0xffffff, unlocked ? 0.25 : 0.12).fillRoundedRect(cx - pillW / 2 + 5, pillY - 14, pillW - 10, 10, 5);
    const pt = this.add.text(cx, pillY - 1, unlocked ? 'DESBLOQUEADA' : 'DESBLOQUEAR LIGA PLATA', { fontFamily: FONT, fontSize: '16px', color: unlocked ? '#3a1a00' : '#e4e7ee' }).setOrigin(0.5).setLetterSpacing(1);
    fitText(pt, pillW - 16);
    c.add([pg, pt]);
  }
  /** Personajes que la Tienda ofrece ahora (2 cada 24 h): nunca el del Pase; los que ya tienes solo con MODO DESARROLLO. */
  private shopCharacters(now: number): ShopItem[] {
    const s = getPlayer();
    const pass = passHeroSkin();
    return shopOffers('skin', now, s).filter((i) => i.id !== `skin:${pass}` && (isDevMode() || !s.owned.includes(i.id)));
  }
  /**
   * Tarjeta de un personaje con el marco tienda-pj (amarillo arriba con el nombre, azul con el retrato, verde abajo con los precios: dinero virtual a la
   * izquierda, CLP a la derecha).
   */
  /**
   * (cambio 922, usuario: "mostrar en la tienda qué pasiva tiene el personaje, ej. etiqueta de AGILIDAD") etiqueta con el icono y el nombre de la
   * pasiva, del color de la pasiva. (cambio 923) Su borde DERECHO en `rx` (abajo a la derecha del retrato), centrada en `cy`, más chica.
   * Solo se muestra (no se toca)
   */
  private passiveTag(c: Phaser.GameObjects.Container, rx: number, cy: number, w: number, skin: string) {
    const def = passiveOf(skin);
    if (!def) return;
    const h = Math.max(22, w * 0.08); // (cambio 923) más chica (antes max(30, w x 0,11))
    const ico = h * 0.36;
    const label = this.add.text(0, cy, def.name, { fontFamily: FONT, fontSize: `${Math.round(h * 0.56)}px`, color: '#ffffff', stroke: '#0a1530', strokeThickness: 4 }).setOrigin(0, 0.5).setLetterSpacing(1);
    fitText(label, w * 0.5);
    const pw = Math.min(w * 0.7, label.displayWidth + ico * 2 + h * 0.9);
    const cx = rx - pw / 2;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(cx - pw / 2 + 2, cy - h / 2 + 4, pw, h, h / 2); // sombra
    g.fillStyle(0x0b1733, 0.92).fillRoundedRect(cx - pw / 2, cy - h / 2, pw, h, h / 2);
    g.fillStyle(def.color, 0.28).fillRoundedRect(cx - pw / 2, cy - h / 2, pw, h, h / 2);
    g.lineStyle(2.5, def.color, 1).strokeRoundedRect(cx - pw / 2, cy - h / 2, pw, h, h / 2);
    const left = cx - pw / 2 + h * 0.35;
    const icon = this.add.graphics({ x: left + ico, y: cy });
    drawPassiveIcon(icon, def.id, ico, def.color);
    label.setX(left + ico * 2 + h * 0.2);
    c.add([g, icon, label]);
  }

  private characterCard(x: number, y: number, w: number, h: number, hero: ShopItem | typeof GUS) {
    const s0 = getPlayer();
    // (02-12-2026) precio según su pasiva (16-12-2026: 170 / 200 y $4.390 / $5.490)
    const it = 'kind' in hero ? { ...hero, price: priceFor(hero, s0.level, s0.owned), clp: clpFor(hero, s0.owned) } : undefined;
    const skin = it ? it.id.split(':')[1] : hero.id;
    const k = w / 961; // px del arte -> pantalla
    const c = this.add.container(0, 0);
    this.body.add(c);
    const cx = x + w / 2;
    if (this.textures.exists('shop-pj-card')) c.add(this.add.image(x, y, 'shop-pj-card').setOrigin(0, 0).setDisplaySize(w, h));
    else c.add(this.add.rectangle(x, y, w, h, 0x0b1733).setOrigin(0));
    // nombre en la franja amarilla
    const nm = this.add.text(cx, y + 200 * k, hero.name.toUpperCase(), { fontFamily: FONT, fontSize: '40px', color: '#ffffff', stroke: '#6a3a00', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(2);
    fitText(nm, w * 0.72);
    c.add(nm);
    // retrato en el fondo azul (por su caja visible), con zoom: sube un poco sobre la franja amarilla y se CORTA donde empieza el verde (no lo toca)
    const p = rosterPortrait(skin);
    if (p && this.textures.exists(p.key)) {
      const sc = (900 * k) / (p.box.y1 - p.box.y0);
      const pcx = (p.box.x0 + p.box.x1) / 2;
      const boxTop = y + 330 * k; // arriba de la caja visible: asoma sobre el amarillo
      const iy = boxTop + (p.h / 2 - p.box.y0) * sc; // centro de la imagen entera
      const ix = cx + (p.w / 2 - pcx) * sc;
      const img = this.add.image(ix, iy, p.key).setScale(sc);
      const cutRow = p.h / 2 + (y + 1190 * k - iy) / sc; // fila de la imagen que cae en el borde de abajo del azul
      img.setCrop(0, 0, p.w, Math.min(p.h, cutRow));
      c.add(img);
    }
    // (cambio 922, usuario) la PASIVA del personaje; (cambio 923) abajo a la DERECHA del retrato (no en la franja del precio) y más chica
    this.passiveTag(c, x + w * 0.94, y + 1140 * k, w, skin);
    const gy = y + 1322 * k;
    if (!it) {
      c.add(this.pill(cx, gy, w * 0.82, 'PRÓXIMAMENTE', 0x24365f, '#dbe5ff'));
      return;
    }
    const s = getPlayer();
    const has = s.owned.includes(it.id);
    if (has && !isDevMode()) return;
    const halfW = w * 0.44;
    const lx = x + w * 0.27;
    const rxp = x + w * 0.73;
    const cant = s.level < it.minLevel || s.gems < it.price;
    const virt = this.add.container(lx, gy);
    const vt = this.add.text(0, 0, it.price.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '26px', color: cant ? '#c9ffe0' : '#ffffff', stroke: '#0a5a2a', strokeThickness: 5 }).setOrigin(0, 0.5);
    fitText(vt, halfW - 44);
    // (03-12-2026, usuario) icono + precio CENTRADOS en su mitad (antes pegados a la izquierda)
    const icoW = 30;
    const gapI = 6;
    const grp = icoW + gapI + vt.displayWidth;
    virt.add(this.cashIcon(-grp / 2 + icoW / 2, 0, 34, it.price));
    vt.setX(-grp / 2 + icoW + gapI);
    virt.add(vt);
    virt.setSize(halfW, 56).setInteractive({ useHandCursor: true });
    virt.on('pointerup', this.tap(() => (has ? this.toast('Modo desarrollo: ya lo tienes (solo se muestra el precio)') : this.confirmBuy(it))));
    const clp = this.add.text(rxp, gy, clpLabel(it.clp), { fontFamily: FONT, fontSize: '22px', color: '#000000', stroke: '#8dffb0', strokeThickness: 5 }).setOrigin(0.5);
    fitText(clp, halfW - 8);
    clp.setInteractive({ useHandCursor: true }).on('pointerup', this.tap(() => this.toast('El pago con dinero real (CLP) llega pronto')));
    const div = this.add.graphics();
    div.lineStyle(3, 0x0a5a2a, 0.55).lineBetween(cx, gy - 22 * 1, cx, gy + 22);
    c.add([virt, clp, div]);
  }  /** Tarjeta de un poder del DEFENSIVO: su icono, nombre, descripción y botón (precio / USAR / EN USO). */
  private defensiveCard(x: number, y: number, w: number, h: number, it: ShopItem) {
    const s = getPlayer();
    const id = it.id.split(':')[1] as DefensivePower;
    const def = defensivePowerDef(id);
    const has = defensiveOwned(s.owned, id);
        const c = this.add.container(0, 0);
    this.body.add(c);
    c.add(this.card(x, y, w, h, { line: has ? def.color : 0x2c3d66, glow: has ? 0.3 : 0.1, rarity: it?.rarity }));
    const sx = x + w / 2;
    // (09-12-2026, usuario) el botón nuevo del poder (btn-def-<id>); sin imagen, el disco dibujado
    const icImg = addDefButton(this, sx, y + 66, id, 36);
    if (icImg) c.add(icImg);
    else {
      const ic = this.add.graphics({ x: sx, y: y + 66 });
      drawDisc(ic, 36, def.color, 0x1b3a6b);
      drawDefensiveIcon(ic, id, 36);
      c.add(ic);
    }
    c.add(this.add.text(sx, y + 128, def.name, { fontFamily: FONT, fontSize: '24px', color: def.css }).setOrigin(0.5));
    c.add(this.add.text(sx, y + 154, shopBlurb('defensive', id, def.desc), { fontFamily: FONT, fontSize: '13px', color: '#9fb4e0', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0));
    if (has) {
      this.ownedBorder(c, x, y, w, h);
      // En la tienda normal queda claro que ya se obtuvo. En desarrollo se conserva el acceso de compra para revisar sus precios.
      c.add(this.viewButton(sx, y + h - 64, w - 24, () => this.openPreview(it), true));
      return;
    }
    const by = y + h - 64;
    const bw = w - 24;
    // (09-12-2026) el METEORO (slowmo) también se ve EN ACCIÓN, como FLASH y ALAS DE FUEGO
    if (!isTopRarity(it.rarity) || id === 'flash' || id === 'wings' || id === 'slowmo') c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), false, isTopRarity(it.rarity)));
    else c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios en el diálogo
  }

  /** Tarjeta de un efecto de CARGA: el aro animado, nombre, descripción y botón (precio / USAR / EN USO / DE TU PERSONAJE). */
  private chargeCard(x: number, y: number, w: number, h: number, it: ShopItem) {
    const s = getPlayer();
    const id = it.id.split(':')[1] as ChargeFxId;
    const def = chargeFxDef(id);
    const skin = s.equipped.skin;
    const has = chargeFxOwned(s.owned, id, skin);
    const bought = s.owned.includes(it.id);
        const c = this.add.container(0, 0);
    this.body.add(c);
    c.add(this.card(x, y, w, h, { line: has ? def.color : 0x2c3d66, glow: has ? 0.3 : 0.1, rarity: it?.rarity }));
    const sx = x + w / 2;
    c.add(chargePreview(this, id, sx, y + 128, Math.min(w - 10, 170)));
    c.add(this.add.text(sx, y + 166, def.name, { fontFamily: FONT, fontSize: '24px', color: def.css }).setOrigin(0.5));
    c.add(this.add.text(sx, y + 190, has && !bought ? 'DE TU PERSONAJE' : shopBlurb('charge', id, def.desc), { fontFamily: FONT, fontSize: '13px', color: '#9fb4e0', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0));
    if (bought) this.ownedBorder(c, x, y, w, h);
    const by = y + h - 64;
    const bw = w - 24;
    // (21-11-2026) el botón de abajo es VER (EN ACCIÓN): dentro se compra o se usa. Lo legendario que no tienes: botones de siempre
    const canView = has || !isTopRarity(it.rarity);
    if (canView) c.add(this.viewButton(sx, by, bw, () => this.openPreview(it), has, isTopRarity(it.rarity)));
    else c.add(this.buyButton(sx, by, bw, it, s.level < it.minLevel)); // (02-12-2026, usuario) COMPRAR: los precios en el diálogo
  }

  /**
   * Paquete de DINERO virtual que se compra con CLP (pendiente de la pasarela de pago). (21-11-2026, usuario) Al estilo de la tienda de gemas de
   * Brawl Stars: arriba (70 %) un fondo morado degradado con el montón de billetes (más grande en cada paquete, `i` = 0 el más chico), la cantidad
   * y, si tiene, la etiqueta POPULAR / MEJOR VALOR en la esquina; abajo (30 %) la parte blanca con el precio en CLP en una píldora negra.
   */
  private cashPackCard(x: number, y: number, w: number, h: number, p: CashPack, i: number) {
    const c = this.add.container(0, 0);
    this.body.add(c);
    const r = 14;
    const barH = Math.round(h * 0.3); // parte blanca: 30 % del alto
    const topH = h - barH;
    const lerp = (a: number, b: number, t: number) => Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(a), Phaser.Display.Color.IntegerToColor(b), 100, Math.round(t * 100));
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, w, h, r);
    g.fillStyle(0x0a1638, 1).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, r + 2);
    g.fillStyle(0xffffff, 1).fillRoundedRect(x, y, w, h, r);
    // morado degradado: franjas de arriba (claro) a abajo (oscuro); las esquinas de arriba, redondeadas con el primer color
    const c0 = 0xb55cff;
    const c1 = 0x5a1fb0;
    g.fillStyle(c0, 1).fillRoundedRect(x, y, w, r * 2, { tl: r, tr: r, bl: 0, br: 0 });
    const steps = 28;
    const y0 = y + r;
    const sh = (topH - r) / steps;
    for (let s = 0; s < steps; s++) {
      const cc = lerp(c0, c1, s / (steps - 1));
      g.fillStyle(Phaser.Display.Color.GetColor(cc.r, cc.g, cc.b), 1).fillRect(x, y0 + s * sh, w, Math.ceil(sh) + 1);
    }
    // brillo suave arriba
    g.fillStyle(0xffffff, 0.14).fillRoundedRect(x + 5, y + 5, w - 10, topH * 0.28, { tl: r - 3, tr: r - 3, bl: 8, br: 8 });
    c.add(g);
    // montón de billetes: más billetes y más grande en cada paquete (pirámide, de abajo hacia arriba), sobre la mitad de arriba
    const layers = [[1], [2], [2, 1], [3, 2], [4, 3], [4, 3, 2]][Math.min(i, 5)];
    const k = (1 + Math.min(i, 5) * 0.12) * Math.min(1, topH / 130);
    const midX = x + w / 2;
    const baseY = y + topH * 0.62;
    const pile = this.add.container(0, 0);
    const packImg = i === 2 ? 'cash-2' : i === 5 ? 'cash-5' : i >= 3 ? 'cash-3' : null; // la 1.ª y la 2.ª, la pirámide de billetes
    if (packImg && this.textures.exists(packImg)) {
      // (21-11-2026, usuario) imagen propia sobre la cantidad
      const src = this.textures.get(packImg).getSourceImage() as { width: number; height: number };
      const iw = Math.min(w * 0.86, topH * 0.6 * (src.width / src.height));
      pile.add(this.add.image(midX, y + topH * 0.4, packImg).setDisplaySize(iw, iw * (src.height / src.width)));
    } else if (i < 2 && this.textures.exists('cash-pack')) {
      // (21-11-2026, usuario) 1.ª card: un fardo chico (dinero-fardo-chico); 2.ª: dos
      const n = i + 1;
      const fs = Math.min(topH * 0.5, w * (n === 1 ? 0.5 : 0.42));
      for (let j = 0; j < n; j++) pile.add(this.add.image(midX + (j - (n - 1) / 2) * fs * 0.85, y + topH * 0.4 + (j % 2) * 5, 'cash-pack').setDisplaySize(fs, fs));
    } else {
      layers.forEach((n, row) => {
        for (let j = 0; j < n; j++) pile.add(this.cashIcon(midX + (j - (n - 1) / 2) * 26 * k, baseY - row * 15 * k + (j % 2) * 3, 40 * k));
      });
    }
    c.add(pile);
    // cantidad, centrada abajo de la parte morada
    const amount = this.add.text(x + w / 2, y + topH - 8, p.cash.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#2a0a5a', strokeThickness: 6 }).setOrigin(0.5, 1);
    fitText(amount, w - 16);
    c.add(amount);
    // precio: píldora negra en la parte blanca
    const pw = w - 22;
    const ph = Math.min(barH - 14, 44);
    const py = y + topH + barH / 2;
    const pill = this.add.graphics();
    pill.fillStyle(0x000000, 1).fillRoundedRect(x + (w - pw) / 2, py - ph / 2, pw, ph, ph / 2);
    c.add(pill);
    const price = this.add.text(x + w / 2, py, clpLabel(p.clp), { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    fitText(price, pw - 16);
    c.add(price);
    // etiqueta POPULAR / MEJOR VALOR: pastilla naranja en la esquina de arriba a la izquierda
    if (p.tag) {
      const rt = this.add.text(x + 14, y + 14, p.tag === 'best' ? 'MEJOR VALOR' : 'POPULAR', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', stroke: '#7a2a00', strokeThickness: 3 }).setOrigin(0, 0.5).setLetterSpacing(1);
      fitText(rt, w - 36);
      const rb = this.add.graphics();
      const tw = rt.displayWidth + 16;
      rb.fillStyle(0x7a2a00, 1).fillRoundedRect(x + 6, y + 3, tw, 24, 12);
      rb.fillStyle(0xff8a1f, 1).fillRoundedRect(x + 8, y + 5, tw - 4, 20, 10);
      c.add(rb);
      rt.setX(x + 14);
      c.add(rt);
    }
    const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', this.tap(() => this.toast('El pago con dinero real (CLP) llega pronto')));
    c.add(hit);
  }  /** Pelota que cruza la tarjeta dejando la estela del efecto (fx/ballTrailFx.ts: cinta, partículas y chispas del Oro). Se repite sola. */
  private trailPreview(c: Phaser.GameObjects.Container, cx: number, cy: number, span: number, id: StyleId) {
    const onScreen = () => c.visible && c.parentContainer.visible;
    const pv = createTrailPreview(this, cx, cy, span, styleLook(id), 1, onScreen, 33);
    c.add(pv.objects);
    c.once(Phaser.GameObjects.Events.DESTROY, () => pv.tween.remove());
  }

  // ================================================================ ver en acción
  private ownedBorder(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r = 20) {
    const g = this.add.graphics();
    g.lineStyle(8, 0xa8f0c0, 0.24).strokeRoundedRect(x, y, w, h, r);
    g.lineStyle(3, 0xa8f0c0, 1).strokeRoundedRect(x, y, w, h, r);
    c.add(g);
  }
  private viewButton(x: number, y: number, w: number, onClick: () => void, owned = false, legendary = false) {
    if (owned && !isDevMode()) return arcadeButton(this, x, y, w, 48, 'COMPRADO', () => undefined, { palette: 'grey', disabled: true });
    // (03-12-2026, usuario) legendaria = dorado
    return this.buyImageButton(x, y, w, this.tap(onClick), legendary) ?? arcadeButton(this, x, y, w, 48, 'COMPRAR', this.tap(onClick), { palette: 'blue' });
  }

  /**
   * (03-12-2026, usuario) botón COMPRAR con imagen (assets/btn-comprar.webp; legendarias: btn-comprar-oro.webp con brillo que pasa y
   * destellos, "shiny"). Con el mismo alto que el botón de antes (48). null si la imagen no cargó.
   */
  private buyImageButton(x: number, y: number, w: number, onClick: () => void, legendary: boolean): Phaser.GameObjects.Container | null {
    const key = legendary ? 'btn-comprar-oro' : 'btn-comprar';
    if (!this.textures.exists(key)) return null;
    const c = this.add.container(x, y + 8); // (03-12-2026, usuario) un poco más abajo en la card
    const src = this.textures.get(key).getSourceImage() as { width: number; height: number };
    const bh = 44; // (03-12-2026, usuario) un poco más pequeño (antes 52)
    const bw = Math.min(w - 6, (bh * src.width) / src.height);
    const im = this.add.image(0, 0, key).setDisplaySize(bw, bh);
    c.add(im);
    if (legendary) {
      // brillo que cruza el botón cada tanto (franja blanca inclinada, recortada al botón con una máscara)
      const shine = this.add.graphics();
      shine.fillStyle(0xffffff, 0.45).fillPoints([{ x: -10, y: -bh / 2 }, { x: 14, y: -bh / 2 }, { x: 2, y: bh / 2 }, { x: -22, y: bh / 2 }], true);
      shine.setBlendMode(Phaser.BlendModes.ADD).setX(-bw / 2 - 30);
      c.add(shine);
      const mk = this.make.graphics({}, false);
      const syncMask = () => {
        const m = c.getWorldTransformMatrix();
        mk.clear().fillStyle(0xffffff).fillRoundedRect(m.tx - (bw / 2 - 6) * m.a, m.ty - (bh / 2 - 6) * m.d, (bw - 12) * m.a, (bh - 12) * m.d, 10 * m.a);
      };
      shine.setMask(mk.createGeometryMask());
      this.tweens.add({ targets: shine, x: bw / 2 + 30, duration: 700, repeat: -1, repeatDelay: 1500, ease: 'Sine.easeInOut', onUpdate: syncMask, onRepeat: syncMask });
      c.once(Phaser.GameObjects.Events.DESTROY, () => mk.destroy());
      for (const [sx0, sy0, d0] of [[-0.42, -0.32, 0], [0.4, -0.3, 500], [0.36, 0.3, 1000]] as const) {
        const st = this.add.star(sx0 * bw, sy0 * bh, 4, 2.5, 9, 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        c.add(st);
        this.tweens.add({ targets: st, alpha: { from: 0, to: 1 }, scale: { from: 0.4, to: 1.2 }, angle: 45, duration: 420, delay: d0, yoyo: true, repeat: -1, repeatDelay: 1100, ease: 'Sine.easeInOut' });
      }
    }
    c.setSize(bw, bh).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.94, duration: 70 }));
    c.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 120 }));
    c.on('pointerup', () => {
      this.tweens.add({ targets: c, scale: 1, duration: 120, ease: 'Back.easeOut' });
      onClick();
    });
    return c;
  }

  /** Botón rojo brillante de la card APOCALIPSIS; abre primero su preview de la Tienda. */
  private apocalipsisPreviewButton(x: number, y: number, w: number, onClick: () => void) {
    const h = 48;
    const c = arcadeButton(this, x, y, w, h, 'COMPRAR', this.tap(onClick), { palette: 'red', noShadow: true });
    const shine = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    c.add(shine);
    const sweep = { x: -w / 2 + 28 };
    const draw = () => {
      shine.clear();
      const sx = sweep.x;
      shine.fillStyle(0xfff4ef, 0.32).fillPoints([
        { x: sx - 13, y: -h * 0.31 }, { x: sx + 5, y: -h * 0.31 },
        { x: sx + 19, y: h * 0.31 }, { x: sx + 1, y: h * 0.31 },
      ], true);
    };
    draw();
    const tw = this.tweens.add({
      targets: sweep, x: w / 2 - 28, duration: 1050, yoyo: true, repeat: -1, ease: 'Linear', onUpdate: draw,
    });
    c.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
    return c;
  }

  // (16-11-2026, usuario) sin precio bajo el botón VER: el precio se ve al entrar (VER EN ACCIÓN). Se quitó priceTag.

  /** (16-11-2026, usuario) icono de DINERO: la imagen del billete (assets/dinero-virtual-1.webp) de `size` px; si no cargó, el dibujo de siempre. */
  private cashIcon(x: number, y: number, size: number, amount = 1, big = false) {
    return shopCashIcon(this, x, y, size, amount, big);
  }

  /**
   * VER EN ACCIÓN (16-11-2026): la pantalla "EN ACCIÓN" de PERSONALIZAR con el artículo de la Tienda (efecto de pelota o defensivo), sin lista ni
   * equipar: solo COMPRAR con dinero virtual o con dinero real. Lo legendario no tiene botón VER.
   */
  private openPreview(it: ShopOffer) {
    this.openPreviewOf(it.kind, it.id.split(':')[1], it);
  }

  /**
   * EN ACCIÓN de cualquier artículo (21-11-2026: también ULTI, ESPECIAL y CARGANDO GOLPE, y lo que ya es tuyo). `it` falta en lo que viene de serie
   * (SMASH de fuego, Zona eléctrica): siempre es tuyo. Dentro: COMPRAR (virtual / real) si no lo tienes; si ya es tuyo, solo se ve (la Tienda no equipa: eso es en PERSONALIZAR).
   */
  private openPreviewOf(kind: ItemKind | 'zone', id: string, it?: ShopOffer) {
    const s = getPlayer();
    const skin = s.equipped.skin;
    type P = { kindLabel: string; name: string; desc: string; color: number; demo: Parameters<typeof openShopPreview>[1]['demo']; owned: boolean };
    let p: P;
    if (kind === 'zone') {
      const zd = ZONE_SKINS[id as ZoneSkinId];
      p = { kindLabel: 'ZONA', name: it?.name ?? zd.name, desc: zd.desc, color: zd.col, demo: (pa, o, i) => createZoneDemo(this, pa, o, i, skin, zd), owned: zoneSkinOwned(s, zd.id) };
    } else if (kind === 'style') {
      const look = styleLook(id as StyleId);
      p = { kindLabel: 'EFECTO DE PELOTA', name: it?.name ?? id, desc: look.perk, color: look.color, demo: (pa, o, i) => createStyleDemo(this, pa, o, i, skin, look), owned: owns(s, `style:${id}` as ItemId) };
    } else if (kind === 'inferno') {
      const d = infernoPowerDef(id as InfernoPower);
      p = { kindLabel: 'ULTI', name: d.ball, desc: d.desc, color: d.color, demo: (pa, o, i) => createSpecialDemo(this, pa, o, i, skin, 'inferno', id), owned: owns(s, `inferno:${id}` as ItemId) };
    } else if (kind === 'smash') {
      const d = smashPowerDef(id as SmashPower);
      p = { kindLabel: 'ESPECIAL', name: d.name, desc: d.desc, color: d.color, demo: (pa, o, i) => createSpecialDemo(this, pa, o, i, skin, 'smash', id), owned: smashOwned(s.owned, id as SmashPower) };
    } else if (kind === 'charge') {
      const d = chargeFxDef(id as ChargeFxId);
      p = { kindLabel: 'CARGANDO GOLPE', name: d.name, desc: d.desc, color: d.color, demo: (pa, o, i) => createSpecialDemo(this, pa, o, i, skin, 'charge', id), owned: chargeFxOwned(s.owned, id as ChargeFxId, skin) };
    } else {
      const d = defensivePowerDef(id as DefensivePower);
      p = { kindLabel: 'DEFENSIVO', name: it?.name ?? d.name, desc: d.desc, color: d.color, demo: (pa, o, i) => createDefensiveDemo(this, pa, o, i, skin, id as DefensivePower), owned: defensiveOwned(s.owned, id as DefensivePower) };
    }
    const root = openShopPreview(this, {
      kindLabel: p.kindLabel,
      name: p.name,
      desc: p.desc,
      color: p.color,
      // (14-12-2026) la ULTI APOCALIPSIS siempre con su rareza (su EN ACCIÓN va a pantalla completa) aunque venga sin oferta
      rarity: it?.rarity ?? (kind === 'inferno' && id === 'apocalipsis' ? 'apocalipsis' : undefined),
      demo: p.demo,
      owned: p.owned,
      showPrices: isDevMode() && !!it, // (21-11-2026, usuario) en modo desarrollo se ven los precios (virtual y CLP) aunque ya sea tuyo
      price: !it || it.realMoneyOnly || !it.available ? null : it.price,
      priceDim: !it || s.level < it.minLevel || s.gems < it.price,
      clp: it?.clp ?? 0,
      discount: it?.discount,
      noCash: () => !!it && !p.owned && getPlayer().gems < it.price,
      onBuyCash: () => it && (p.owned ? this.toast('Modo desarrollo: ya lo tienes (solo se muestra el precio)') : this.confirmBuy(it)),
      onBuyReal: () => this.toast(it && s.level < it.minLevel ? `Necesitas nivel ${it.minLevel}` : 'El pago con dinero real (CLP) llega pronto'),
      guideCash: this.shopGuide && kind === 'defensive', // (26-11-2026, usuario) tutorial: la mano en COMPRAR con dinero virtual
    });
    // (17-11-2026) mientras la demostración está abierta, la Tienda de atrás no se dibuja: la demostración usa los efectos del partido
    // (pelota, humo, sombras, cinemática) y, con ~40 tarjetas debajo, el móvil se pegaba. El velo oscuro apenas la dejaba ver.
    const resume = this.freezeShop();
    root.once(Phaser.GameObjects.Events.DESTROY, () => {
      resume();
      if (!this.sys.isActive() || !this.body.scene) return;
      this.body.setVisible(true);
      this.setScroll(this.scrollY); // devuelve la flecha GRATIS a su estado
    });
  }

  /**
   * Congela la Tienda mientras se ve una demostración (VER): no se dibuja y se PAUSAN todas sus animaciones (tweens de tarjetas, destellos,
   * estelas, brillos) y sus relojes (cuenta atrás, regalo), para que la demostración tenga todo el procesador. Los tweens de la demostración
   * no se tocan (se crean después). Devuelve la función que lo deja todo como estaba.
   */
  private freezeShop() {
    this.body.setVisible(false);
    this.freeArrow?.setVisible(false);
    // objetos de la Tienda (contenido y flecha) para reconocer sus tweens
    const mine = new Set<unknown>();
    const walk = (o: Phaser.GameObjects.GameObject) => {
      mine.add(o);
      (o as Phaser.GameObjects.Container).list?.forEach(walk);
    };
    walk(this.body);
    if (this.freeArrow) walk(this.freeArrow);
    const cardTweens = new Set(this.cardTweens);
    const paused: Phaser.Tweens.Tween[] = [];
    for (const tw of this.tweens.getTweens()) {
      if (tw.isPaused()) continue;
      if (cardTweens.has(tw) || tw.targets.some((t) => mine.has(t))) {
        tw.pause();
        paused.push(tw);
      }
    }
    const timers = [this.rotTimer, this.giftTimer].filter((t): t is Phaser.Time.TimerEvent => !!t && !t.paused);
    timers.forEach((t) => (t.paused = true));
    return () => {
      for (const tw of paused) if (!tw.isDestroyed()) tw.resume();
      for (const t of timers) t.paused = false;
    };
  }
  // ================================================================ compra
  /** nombre de cada categoría para el aviso del cambio de ofertas */
  private static readonly KIND_LABEL: Partial<Record<ItemKind, string>> = { skin: 'Nuevos personajes', charge: 'Cargando golpe', inferno: 'Habilidades ULTI', smash: 'Habilidades especiales', defensive: 'Habilidades defensivas', zone: 'Zona' };
  /**
   * (21-11-2026, usuario) CAMBIAR las ofertas de una categoría (se toca su reloj): REROLL_PRICE de dinero virtual, una vez por semana y por
   * categoría (se reinicia el lunes); trae otros ítems. Si no hay más que mostrar o ya se usó esta semana, solo avisa (no cobra).
   */
  private rerollDialog(kind: ItemKind) {
    const s = getPlayer();
    const now = Date.now();
    if (!canReroll(kind)) return this.toast(ERRORS.nothing_to_change);
    if (rerolledThisWeek(s, kind, now)) return this.toast(ERRORS.already_rerolled);
    if (s.gems < REROLL_PRICE) return this.toast(`Te faltan ${(REROLL_PRICE - s.gems).toLocaleString('es-CL')} de dinero`);
    const W = this.scale.width;
    const H = this.scale.height;
    const close = () => {
      this.modal.forEach((o) => o.destroy());
      this.modal = [];
    };
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.72).setOrigin(0).setDepth(8000).setInteractive();
    shade.on('pointerdown', close);
    const pw = Math.min(560, W - 60);
    const ph = 400;
    const panel = this.add.container(W / 2, H / 2).setDepth(8001);
    panel.add(this.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive());
    panel.add(this.card(-pw / 2, -ph / 2, pw, ph, { line: GOLD, glow: 0.3, r: 24 }));
    panel.add(this.add.text(0, -ph / 2 + 50, '¿CAMBIAR OFERTAS?', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(1));
    panel.add(this.add.text(0, -ph / 2 + 98, ShopScene.KIND_LABEL[kind] ?? '', { fontFamily: FONT, fontSize: '24px', color: '#dbe5ff' }).setOrigin(0.5));
    panel.add(this.add.text(0, -ph / 2 + 142, 'Salen otros ítems. Una vez por semana\npor sección (se reinicia el lunes).', { fontFamily: FONT, fontSize: '17px', color: '#9fb4e0', align: 'center' }).setOrigin(0.5));
    panel.add(this.cashIcon(-46, -ph / 2 + 206, 40, REROLL_PRICE));
    panel.add(this.add.text(-22, -ph / 2 + 206, REROLL_PRICE.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '32px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0, 0.5));
    panel.add(this.add.text(0, -ph / 2 + 244, `Te quedarán ${(s.gems - REROLL_PRICE).toLocaleString('es-CL')} de dinero`, { fontFamily: FONT, fontSize: '17px', color: '#7f93bf' }).setOrigin(0.5));
    const bw = (pw - 70) / 2;
    const by = ph / 2 - 62;
    panel.add(arcadeButton(this, -bw / 2 - 10, by, bw, 76, 'CANCELAR', close, { palette: 'blue' }));
    panel.add(arcadeButton(this, bw / 2 + 10, by, bw, 76, 'CAMBIAR', () => {
      close();
      const res = playOp('tienda.cambiar', [kind]); // (cambio 832) el servidor cobra el cambio
      if (!res.ok) return this.toast(ERRORS[res.error] ?? 'No se pudo cambiar');
      this.celebrate();
      this.build();
    }, { palette: 'yellow' }));
    panel.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.modal = [shade, panel];
  }  /** (02-12-2026, usuario) tarjetas LEGENDARIAS: un botón COMPRAR; el precio en dinero y en dinero real se eligen en el diálogo */
  private buyButton(x: number, y: number, w: number, it: ShopItem, lowLevel: boolean) {
    if (!lowLevel) {
      const img = this.buyImageButton(x, y, w, this.tap(() => this.buyOptions(it)), isTopRarity(it.rarity));
      if (img) return img;
    }
    return arcadeButton(this, x, y, w, 48, lowLevel ? `NIVEL ${it.minLevel}` : 'COMPRAR', this.tap(() => (lowLevel ? this.toast(`Necesitas nivel ${it.minLevel}`) : this.buyOptions(it))), { palette: 'yellow', disabled: lowLevel });
  }

  private buyOptions(it: ShopItem) {
    const cash = !it.realMoneyOnly;
    const ph = cash ? 380 : 300;
    const { root, panel, width } = shopPurchasePanel(this, 'COMPRAR', ph, this.shopGuide ? 8200 : 8000);
    panel.add(this.add.text(0, -ph / 2 + 100, it.name, { fontFamily: FONT, fontSize: '26px', color: '#ffd23f' }).setOrigin(0.5));
    const bw = width - 90;
    let yy = -ph / 2 + 165;
    if (cash) {
      panel.add(shopCashButton(this, yy, bw, it.price, getPlayer().gems < it.price, () => {
        if (getPlayer().gems < it.price) return void slideAlert(this, 'No tienes dinero suficiente');
        root.destroy();
        this.confirmBuy(it);
      }, isTopRarity(it.rarity)));
      yy += 70;
    }
    panel.add(arcadeButton(this, 0, yy, bw, 52, clpLabel(it.clp), () => this.toast('El pago con dinero real (CLP) llega pronto'), { palette: 'green' }));
    panel.add(arcadeButton(this, 0, ph / 2 - 52, Math.min(240, bw), 60, 'CANCELAR', () => root.destroy(), { palette: 'blue' }));
    this.modal = [root];
    root.once('destroy', () => { this.modal = []; });
  }

  private confirmBuy(it: ShopOffer) {
    const s = getPlayer();
    if (it.realMoneyOnly) return this.toast('Solo con dinero real (CLP): llega pronto');
    if (s.level < it.minLevel) return this.toast(`Necesitas nivel ${it.minLevel}`);
    if (s.gems < it.price) return void slideAlert(this, 'No tienes dinero suficiente');
    const kind = it.kind === 'style' ? 'Estilo' : it.kind === 'inferno' ? 'Habilidad ULTI' : it.kind === 'charge' ? 'Cargando golpe'
      : it.kind === 'defensive' ? 'Poder defensivo' : it.kind === 'smash' ? 'SMASH' : it.kind === 'skin' ? 'Personaje' : 'Habilidad';
    const root = openCashConfirmation(this, {
      item: `${kind} ${it.name}`, price: it.price, balance: s.gems, depth: this.shopGuide ? 8200 : 8000,
      big: isTopRarity(it.rarity), discount: it.discount, onBuy: () => this.buy(it), art: this.itemArt(it),
    });
    this.modal = [root];
    root.once('destroy', () => { this.modal = []; });
  }

  /** Lo comprado en la ventana actual sigue a la vista hasta la siguiente rotación. */
  private offerView() {
    const now = Date.now();
    let map: Record<string, number> = {};
    try {
      map = JSON.parse(localStorage.getItem(SHOP_KEEP_KEY) ?? '{}') as Record<string, number>;
    } catch {
      map = {};
    }
    const keep = Object.keys(map).filter((id) => {
      const rot = ROTATION[id.split(':')[0] as ItemKind];
      return rot && rotationWindow(now, rot.hours).id === map[id];
    }) as ItemId[];
    return { ...getPlayer(), keep };
  }
  private rememberBuy(id: ItemId) {
    const rot = ROTATION[id.split(':')[0] as ItemKind];
    if (!rot) return;
    try {
      const map = JSON.parse(localStorage.getItem(SHOP_KEEP_KEY) ?? '{}') as Record<string, number>;
      map[id] = rotationWindow(Date.now(), rot.hours).id;
      localStorage.setItem(SHOP_KEEP_KEY, JSON.stringify(map));
    } catch {
      /* sin almacenamiento: lo comprado se cambia al reconstruir */
    }
  }

  private buy(it: ShopItem) {
    const { id, price } = it;
    const { keep } = this.offerView();
    const res = playOp('tienda.comprar', [id, price, [...keep]]); // (cambio 832) el precio lo calcula el servidor
    if (!res.ok) {
      if (res.error === 'not_in_shop' || res.error === 'price_changed') this.build();
      return this.toast(ERRORS[res.error] ?? 'No se pudo comprar');
    }
    this.rememberBuy(id);
    playBoughtFx(this, this.itemArt(it)); // (08-12-2026, usuario) ¡COMPRADO! grande, lo comprado debajo con brillo y la pantalla vibra
    this.build();
    if (this.shopGuide && id.startsWith('defensive:')) {
      // (26-11-2026, usuario) compraste tu defensivo: lo EQUIPAS (obligado) y vuelves al menú (allí, AMIGOS)
      this.shopGuide = false;
      this.scrollLock = false;
      this.shopGuideClear();
      this.guideBlock(); // (02-12-2026) hasta que sale EQUIPAR no se toca otra sección
      this.time.delayedCall(1100, () => this.equipBoughtDialog(id));
    }
  }

  // ---------------------------------------------------------------- GUÍA DE LA TIENDA (nivel 5; 26-11-2026, usuario)
  private shopGuide = false;
  /** (26-11-2026) la guía fija la pantalla en los DEFENSIVOS */
  private scrollLock = false;
  /** (26-11-2026, usuario) la guía de la tienda lleva al REGALO aunque el del día ya se hubiera recogido (una vez) */
  private guideGiftPending() {
    return this.shopGuide && !getPlayer().tutorial?.includes(GUIDE.shopGift);
  }
  private giftAvailable() {
    return this.guideGiftPending() || shopGiftStatus().available;
  }
  private defRect = { x: 0, y: 0, w: 0, h: 0 };
  /** x de cada card de DEFENSIVO (la mano pasa por las 3) */
  private defXs: number[] = [];
  private handCycle?: Phaser.Time.TimerEvent;
  private shopGuideObjs: Phaser.GameObjects.GameObject[] = [];
  /**
   * (02-12-2026, usuario) nivel 5, guía de la TIENDA: mientras la pantalla baja sola al REGALO o a los DEFENSIVOS (antes de que salga el
   * opaco del paso) se podía tocar otra sección y meterse en ella. Ahora una capa invisible tapa todo desde que empieza cada paso hasta que
   * aparece su opaco (guideFocus).
   */
  private guideBlocker?: Phaser.GameObjects.Rectangle;
  private guideBlock() {
    if (this.guideBlocker?.active) return;
    this.guideBlocker = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.001).setOrigin(0).setScrollFactor(0).setDepth(8095).setInteractive();
  }
  private guideUnblock() {
    this.guideBlocker?.destroy();
    this.guideBlocker = undefined;
  }
  private shopGuideClear() {
    this.handCycle?.remove();
    this.handCycle = undefined;
    this.shopGuideObjs.forEach((o) => o.destroy());
    this.shopGuideObjs = [];
  }
  /** (26-11-2026, usuario) diálogo tras comprar en la guía: EQUIPAR (obligado; CERRAR apagado). Equipado: VUELVE AL MENÚ */
  private equipBoughtDialog(id: ItemId) {
    if (!this.sys.isActive()) return;
    this.guideUnblock();
    // (26-11-2026, usuario) diseño nuevo: ¡ES TUYO!, el ICONO del defensivo con brillo, su nombre y qué hace; EQUIPAR a todo lo ancho
    // y abajo CERRAR (apagado: en la guía hay que equiparlo)
    const W = this.scale.width;
    const H = this.scale.height;
    const it = shopItem(id);
    const dp = id.slice('defensive:'.length) as DefensivePower;
    const def = defensivePowerDef(dp);
    const root = this.add.container(0, 0).setDepth(9500);
    root.add(this.add.rectangle(0, 0, W, H, 0x02060f, 0.85).setOrigin(0).setInteractive());
    const pw = Math.min(560, W - 50);
    const ph = 660; // (26-11-2026, usuario) más alto: EQUIPAR más abajo, lejos del descriptor
    const cx = W / 2;
    const top = H / 2 - ph / 2;
    root.add(this.card(cx - pw / 2, top, pw, ph, { line: def.color, glow: 0.35, rarity: it?.rarity, r: 26 }));
    root.add(this.add.text(cx, top + 50, '¡DEFENSIVO COMPRADO!', { fontFamily: FONT, fontSize: '38px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 8 }).setOrigin(0.5).setLetterSpacing(2));
    // icono grande con rayos de luz detrás
    const iy = top + 190;
    const rays = this.add.graphics({ x: cx, y: iy }).setBlendMode(Phaser.BlendModes.ADD);
    drawFadingRays(rays, 10, 170, def.color, 0.3); // (26-11-2026, usuario) se difuminan al alejarse
    root.add(rays);
    this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
    const icImg = addDefButton(this, cx, iy, dp, 62); // (09-12-2026) el botón nuevo del poder
    const ic = icImg ? this.add.container(cx, iy, [icImg.setPosition(0, 0)]) : this.add.graphics({ x: cx, y: iy });
    if (!icImg) {
      drawDisc(ic as Phaser.GameObjects.Graphics, 62, def.color, 0x1b3a6b);
      drawDefensiveIcon(ic as Phaser.GameObjects.Graphics, dp, 62);
    }
    root.add(ic);
    ic.setScale(0.3);
    this.tweens.add({ targets: ic, scale: 1, duration: 480, ease: 'Back.easeOut' });
    root.add(this.add.text(cx, top + 300, def.name.toUpperCase(), { fontFamily: FONT, fontSize: '38px', color: def.css, stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5));
    // (26-11-2026, usuario) bajo el nombre, la RAREZA (ESPECIAL…) en vez de DEFENSIVO
    // (26-11-2026, usuario) la rareza en su color: ESPECIAL = el del borde (el del poder); ÉPICA = morado con brillo; LEGENDARIA = dorado con brillo
    const rar = it?.rarity ?? 'especial';
    const rcol = isTopRarity(rar) ? '#ffd23f' : rar === 'epica' ? '#c46bff' : def.css;
    const rt = this.add.text(cx, top + 340, (RARITY_LABEL[rar] ?? 'ESPECIAL').toUpperCase(), { fontFamily: FONT, fontSize: '20px', color: rcol, stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5).setLetterSpacing(3);
    root.add(rt);
    if (isTopRarity(rar) || rar === 'epica') {
      const shine = this.add.text(cx, top + 340, rt.text, { fontFamily: FONT, fontSize: '20px', color: isTopRarity(rar) ? '#fff4b8' : '#ecd2ff' }).setOrigin(0.5).setLetterSpacing(3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      root.add(shine);
      this.tweens.add({ targets: shine, alpha: { from: 0, to: 0.85 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      for (let k = 0; k < 3; k++) {
        const st = this.add.star(cx + (k - 1) * rt.width * 0.45, top + 330 + (k % 2) * 16, 4, 2, 7, 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(0);
        root.add(st);
        this.tweens.add({ targets: st, scale: { from: 0, to: 1.1 }, alpha: { from: 1, to: 0 }, angle: 90, delay: k * 350, duration: 650, repeat: -1, repeatDelay: 500 });
      }
    }
    root.add(this.add.text(cx, top + 372, def.desc, { fontFamily: FONT, fontSize: '19px', color: '#dbe5ff', align: 'center', wordWrap: { width: pw - 70 } }).setOrigin(0.5, 0));
    const bw = pw - 60;
    const eqY = top + ph - 132;
    const eq = arcadeButton(this, cx, eqY, bw, 76, 'EQUIPAR', () => {
      setDefensive(dp);
      commit((s) => markTutorialSeen(s, GUIDE.shop));
      hand.destroy();
      sfx(this, 'equipar');
      this.tweens.add({ targets: root, alpha: 0, duration: 200, onComplete: () => root.destroy() });
      this.time.delayedCall(260, () => {
        if (this.sys.isActive()) this.shopGuideObjs.push(guideFocus(this, { x: 54, y: 64, w: 78, h: 78 }, 'VUELVE AL MENÚ', { textDy: 34 }));
      });
    }, { palette: 'yellow', noShadow: true }); // (26-11-2026, usuario) sin la sombra 3D
    root.add(eq);
    root.add(arcadeButton(this, cx, top + ph - 52, bw, 56, 'CERRAR', () => undefined, { palette: 'grey', disabled: true }));
    const hand = tapHint(this, cx + bw / 2 - 40, eqY + 6, 9600);
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 200 });
  }

  /** baja (animado) hasta `contentY` arriba de la pantalla y luego `then` */
  private shopGuideScroll(contentY: number, then: () => void) {
    const target = Phaser.Math.Clamp(contentY, 0, this.maxScroll);
    const from = { v: this.scrollY };
    this.tweens.add({ targets: from, v: target, duration: 900, ease: 'Cubic.easeInOut', onUpdate: () => this.setScroll(from.v), onComplete: then });
  }
  /** 1) el REGALO (dinero); 2) un DEFENSIVO (Destello, Sombra o Patinaje) */
  private shopGuideStep() {
    if (!this.shopGuide || !this.sys.isActive()) return this.guideUnblock();
    this.shopGuideClear();
    this.guideBlock();
    const W = this.scale.width;
    const H = this.scale.height;
    if (this.giftAvailable()) {
      const cardTop = this.giftY + 30 + 34;
      this.shopGuideScroll(cardTop - H * 0.4, () => {
        if (!this.shopGuide) return;
        const cy = cardTop + 95 - this.scrollY;
        // (26-11-2026, usuario) toda la tienda OPACA menos la card del regalo, con REGALO DIARIO y la mano
        this.guideUnblock();
        this.shopGuideObjs.push(guideFocus(this, { x: W / 2, y: cy, w: W - 60, h: 190 }, 'REGALO DIARIO', { textUp: 30, dim: 0.88, fadeMs: 600 })); // (26-11-2026, usuario) más arriba (no choca con REGALO GRATIS) y más opaco
      });
      return;
    }
    // (26-11-2026, usuario) ya compraste uno (p. ej. se cerró el juego antes de equiparlo): directo a EQUIPARLO, sin volver a comprar
    const bought = TUTORIAL_DEFENSIVES.find((id) => owns(getPlayer(), id));
    if (bought) {
      this.shopGuide = false;
      this.guideUnblock();
      this.equipBoughtDialog(bought);
      return;
    }
    // (18-12-2026, usuario) al llegar a COMPRAR UN DEFENSIVO siempre alcanza (si no, el tutorial no sigue): se completa aquí también (idempotente)
    if (getPlayer().gems < TUTORIAL_PRICE && !isDevMode()) playOp('tutorial.dinero', []);
    // (26-11-2026, usuario) los 3 DEFENSIVOS: pantalla FIJA (sin scroll), opaco salvo las 3 cards; mano en COMPRAR; elige el que quiera
    const r = this.defRect;
    this.shopGuideScroll(r.y - H * 0.3, () => {
      if (!this.shopGuide) return;
      this.scrollLock = true;
      const top = r.y - this.scrollY;
      this.guideUnblock();
      this.shopGuideObjs.push(guideFocus(this, { x: W / 2, y: top + r.h / 2, w: W - 30, h: r.h + 10 }, 'COMPRA UN DEFENSIVO', { hand: false, dim: 0.88, fadeMs: 600, textSize: 40, textColor: '#ffd23f' /* (09-12-2026, usuario) más grande y en amarillo */ }));
      // (26-11-2026, usuario) bajo las cards: ACTUALMENTE TIENES: y el dinero con el fardo
      const ty0 = top + r.h + 80; // (26-11-2026, usuario) más abajo y más grande
      const lbl = this.add.text(W / 2, ty0, 'ACTUALMENTE TIENES:', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setDepth(8150);
      const amt = this.add.text(0, ty0 + 58, getPlayer().gems.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '48px', color: '#8dffad', stroke: '#0a1638', strokeThickness: 8 }).setOrigin(0, 0.5).setDepth(8150);
      const ic = this.textures.exists('cash-pack') ? this.add.image(0, ty0 + 58, 'cash-pack').setDepth(8150) : null;
      if (ic) ic.setScale(54 / Math.max(ic.width, ic.height));
      const iw = ic ? 60 : 0;
      const x0 = W / 2 - (amt.width + iw) / 2;
      amt.setX(x0);
      ic?.setPosition(x0 + amt.width + 10 + 27, ty0 + 58);
      this.shopGuideObjs.push(lbl, amt, ...(ic ? [ic] : []));
      // (26-11-2026, usuario) la mano toca 2 veces el COMPRAR de una card y pasa a la siguiente (las 3)
      let k = 0;
      let hand: Phaser.GameObjects.Container | undefined;
      const next = () => {
        hand?.destroy();
        if (!this.shopGuide) return;
        const xs = this.defXs.length ? this.defXs : [r.x];
        hand = tapHint(this, xs[k % xs.length] + r.w / 2, top + r.h - 34, 8150);
        this.shopGuideObjs.push(hand);
        k++;
      };
      next();
      this.handCycle = this.time.addEvent({ delay: 900, loop: true, callback: next }); // (26-11-2026, usuario) una pulsación por botón
    });
  }

  private celebrate() {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add.text(W / 2, H * 0.42, '¡COMPRADO!', { fontFamily: FONT, fontSize: '56px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 10 }).setOrigin(0.5).setDepth(9000).setScale(0);
    this.tweens.add({ targets: t, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 1000, duration: 400, onComplete: () => t.destroy() });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const st = this.add.star(W / 2, H * 0.42, 5, 5, 12, Phaser.Utils.Array.GetRandom([GOLD, 0xffffff, 0x6fd0ff])).setDepth(8999).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: st, x: W / 2 + Math.cos(a) * 220, y: H * 0.42 + Math.sin(a) * 160, angle: 300, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => st.destroy() });
    }
  }

  // ================================================================ piezas
  /** Saldo en la cabecera: solo el dinero (billetes), que es con lo que se compra en la Tienda. */
  private cashPill(right: number, y: number) {
    const c = this.add.container(0, y);
    const bg = this.add.graphics();
    const cash = this.cashIcon(0, 0, 34);
    this.cashText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(1, 0.5);
    c.add([bg, cash, this.cashText]);
    const layout = () => {
      bg.clear();
      const w = this.cashText.width + 66;
      bg.fillStyle(0x000000, 0.35).fillRoundedRect(right - w + 3, -22 + 4, w, 44, 22);
      bg.fillStyle(0x0a1638, 0.95).fillRoundedRect(right - w, -22, w, 44, 22).lineStyle(2.5, 0x2b7a40, 1).strokeRoundedRect(right - w, -22, w, 44, 22);
      cash.setPosition(right - w + 26, 0);
      this.cashText.setX(right - 14);
    };
    this.data.set('cashLayout', layout);
    this.refreshCash();
  }

  private refreshCash() {
    if (!this.cashText?.active) return;
    this.cashText.setText(getPlayer().gems.toLocaleString('es-CL'));
    (this.data.get('cashLayout') as () => void)?.();
  }

  /** Icono (i) tocable: abre la explicación de la sección. */
  private infoButton(x: number, y: number, info: Info) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillCircle(2, 3, 16);
    g.fillStyle(NEON, 1).fillCircle(0, 0, 16);
    g.lineStyle(2.5, 0xffffff, 0.9).strokeCircle(0, 0, 16);
    const t = this.add.text(0, 1, 'i', { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    c.add([g, t]);
    // zona táctil más grande que el dibujo (dedo)
    c.setSize(48, 48).setInteractive({ useHandCursor: true });
    c.on('pointerup', this.tap(() => {
      this.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      this.infoDialog(info);
    }));
    return c;
  }

  /** Diálogo con la explicación de una sección; se cierra con ENTENDIDO o tocando fuera. */
  private infoDialog(info: Info) {
    if (this.modal.length) return;
    const W = this.scale.width;
    const H = this.scale.height;
    const close = () => {
      this.modal.forEach((o) => o.destroy());
      this.modal = [];
    };
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.72).setOrigin(0).setDepth(8000).setInteractive();
    shade.on('pointerdown', close);
    const pw = Math.min(600, W - 60);
    const body = this.add.text(0, 0, info.text, { fontFamily: FONT, fontSize: '21px', color: '#dbe5ff', align: 'center', lineSpacing: 6, wordWrap: { width: pw - 70 } }).setOrigin(0.5, 0);
    const ph = 104 + body.height + 128;
    const panel = this.add.container(W / 2, H / 2).setDepth(8001);
    panel.add(this.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive());
    panel.add(this.card(-pw / 2, -ph / 2, pw, ph, { line: NEON, glow: 0.3, r: 24 }));
    const title = this.add.text(0, -ph / 2 + 52, info.title, { fontFamily: FONT, fontSize: '32px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2);
    fitText(title, pw - 40);
    panel.add(title);
    body.setPosition(0, -ph / 2 + 100);
    panel.add(body);
    panel.add(arcadeButton(this, 0, ph / 2 - 62, Math.min(300, pw - 80), 76, 'ENTENDIDO', close, { palette: 'yellow' }));
    panel.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.modal = [shade, panel];
  }

  /**
   * Fondo de tarjeta de PODER ULTI: degradado morado con brillo (sin borde). El degradado y el reflejo superior
   * se pintan una vez en un canvas (por tamaño); encima pasa cada tanto un destello diagonal recortado a la tarjeta.
   */
  private ultiCardBg(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, look: boolean | 'apoc' = false) {
    // (13-12-2026, usuario) 'apoc' = APOCALIPSIS: negro con fuego rojo desde abajo, aro rojo y destellos rojos (se trata como legendaria en lo demás)
    const apoc = look === 'apoc';
    const legend = !!look;
    const r = 20;
    const cw = Math.round(w);
    const key = `shop-ulti-bg-${apoc ? 'a' : legend ? 'g' : 'p'}-${cw}x${h}`;
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, w, h, r);
    c.add(shadow);
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, cw, h);
      if (tex) {
        const ctx = tex.getContext();
        const path = () => {
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.arcTo(cw, 0, cw, h, r);
          ctx.arcTo(cw, h, 0, h, r);
          ctx.arcTo(0, h, 0, 0, r);
          ctx.arcTo(0, 0, cw, 0, r);
          ctx.closePath();
        };
        path();
        const lin = ctx.createLinearGradient(0, 0, cw * 0.35, h);
        // (21-11-2026, usuario) LEGENDARIA: dorada (mismos tonos que el botón dorado de la ULTI legendaria) en vez del morado
        lin.addColorStop(0, apoc ? '#2a0000' : legend ? '#ffe27a' : ULTI_TOP);
        lin.addColorStop(0.5, apoc ? '#0a0000' : legend ? '#d99400' : ULTI_MID);
        lin.addColorStop(1, apoc ? '#b8140a' : legend ? '#6a3d00' : ULTI_BOT);
        ctx.fillStyle = lin;
        ctx.fill();
        ctx.save();
        path();
        ctx.clip();
        // halo claro tras la bola
        const rad = ctx.createRadialGradient(cw / 2, 78, 4, cw / 2, 78, Math.max(cw, 150) * 0.75);
        rad.addColorStop(0, apoc ? 'rgba(255,70,20,0.55)' : legend ? 'rgba(255,244,196,0.7)' : 'rgba(214,170,255,0.55)');
        rad.addColorStop(1, apoc ? 'rgba(255,70,20,0)' : legend ? 'rgba(255,244,196,0)' : 'rgba(214,170,255,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, cw, h);
        // reflejo superior (brillo "de vidrio")
        const gloss = ctx.createLinearGradient(0, 0, 0, h * 0.45);
        gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(0, 0, cw, h * 0.45);
        ctx.restore();
        tex.refresh();
      }
    }
    if (this.textures.exists(key)) c.add(this.add.image(x, y, key).setOrigin(0).setDisplaySize(w, h));
    else c.add(this.add.graphics().fillStyle(0x5a22b8, 1).fillRoundedRect(x, y, w, h, r));

    // APOCALIPSIS: borde negro con halo rojo pulsante y destellos móviles, como el Pase.
    if (apoc) {
      const halo = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      halo.lineStyle(12, 0xff2412, 0.38).strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
      c.add(halo);
      const haloTw = this.tweens.add({ targets: halo, alpha: { from: 0.35, to: 0.9 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      c.once(Phaser.GameObjects.Events.DESTROY, () => haloTw.remove());

      const frame = this.add.graphics();
      frame.lineStyle(7, 0x050000, 1).strokeRoundedRect(x - 1, y - 1, w + 2, h + 2, r + 1);
      frame.lineStyle(3, 0xff3218, 1).strokeRoundedRect(x, y, w, h, r);
      frame.lineStyle(1.5, 0x000000, 1).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, r - 4);
      c.add(frame);

      // Dos destellos opuestos recorren el marco, con estela roja y blanca.
      const edge = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      c.add(edge);
      const per = 2 * (w + h);
      const at = (d: number) => {
        const t = ((d % per) + per) % per;
        if (t < w) return { px: x + t, py: y };
        if (t < w + h) return { px: x + w, py: y + (t - w) };
        if (t < 2 * w + h) return { px: x + w - (t - w - h), py: y + h };
        return { px: x, py: y + h - (t - 2 * w - h) };
      };
      const run = { d: 0 };
      const trail = 120;
      let lastEdge = 0;
      const edgeTw = this.tweens.add({
        targets: run, d: per, duration: 2600, repeat: -1,
        onUpdate: () => {
          if (!c.visible || this.time.now - lastEdge < 33) return;
          lastEdge = this.time.now;
          edge.clear();
          for (const off of [0, per / 2]) {
            for (let k = 0; k < 6; k++) {
              const a = at(run.d + off - (k * trail) / 6);
              const b = at(run.d + off - ((k + 1) * trail) / 6);
              const f = 1 - k / 6;
              edge.lineStyle(6 * f + 2, k < 2 ? 0xffb09a : 0xff3218, 0.9 * f).lineBetween(a.px, a.py, b.px, b.py);
            }
            const head = at(run.d + off);
            edge.fillStyle(0xffffe8, 0.95).fillCircle(head.px, head.py, 4);
          }
        },
      });
      c.once(Phaser.GameObjects.Events.DESTROY, () => edgeTw.remove());
    } else if (legend) c.add(this.add.graphics().lineStyle(3, 0xffe27a, 1).strokeRoundedRect(x, y, w, h, r));
    // destello diagonal que cruza la tarjeta (recortado al contorno redondeado)
    const shape = roundedPoly(x, y, w, h, r);
    const shine = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    c.add(shine);
    const st = { t: 0 };
    // LEGENDARIA: destello más ancho, más fuerte y más seguido ("shiny")
    const band = legend ? 52 : 34;
    const slant = h * 0.45;
    const tw = this.tweens.add({
      targets: st,
      t: { from: 0, to: 1 },
      duration: legend ? 900 : 1100,
      delay: Phaser.Math.Between(300, legend ? 900 : 1800),
      repeat: -1,
      repeatDelay: legend ? 1100 : 2600,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!shine.active) {
          tw.remove();
          return;
        }
        if (!c.visible) return; // fuera de pantalla: no se redibuja
        shine.clear();
        const bx = x - band - slant + st.t * (w + band + slant * 2);
        const quad = [
          { x: bx, y: y + h },
          { x: bx + band, y: y + h },
          { x: bx + band + slant, y },
          { x: bx + slant, y },
        ];
        const pts = clipConvex(quad, shape);
        if (pts.length >= 3) shine.fillStyle(apoc ? 0xff6a3a : 0xffffff, legend ? 0.42 : 0.2).fillPoints(pts, true);
      },
    });
    this.cardTweens.push(tw);
    // chispas que titilan sobre la tarjeta (la legendaria, más y doradas)
    for (let i = 0; i < (legend ? 6 : 3); i++) {
      const sp = this.add
        .star(x + Phaser.Math.Between(16, Math.max(17, w - 16)), y + Phaser.Math.Between(16, legend ? Math.max(40, h - 70) : 130), 4, legend ? 2 : 1.5, legend ? 8 : 6, apoc ? 0xff7a3a : legend ? 0xfff3b0 : 0xf3e6ff, 1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0);
      c.add(sp);
      this.tweens.add({ targets: sp, alpha: { from: 0, to: 0.9 }, angle: 90, duration: 700, delay: Phaser.Math.Between(0, 2400), yoyo: true, repeat: -1, repeatDelay: Phaser.Math.Between(900, 2200) });
    }
    if (apoc) this.apocBolts(c, x, y, w, h, r);
  }

  /**
   * (13-12-2026, usuario) RAYOS ROJOS de la card APOCALIPSIS: cada ~0,5-1,3 s un rayo en zigzag entra desde el borde (con una rama)
   * y otro chisporrotea a lo largo del marco; duran ~170 ms, parpadean y encienden el aro. Todo por código (Graphics ADD).
   */
  private apocBolts(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: number) {
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    c.add(g);
    const rnd = Phaser.Math.FloatBetween;
    const jag = (ax: number, ay: number, bx: number, by: number, n: number, amp: number) => {
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      const pts: Phaser.Types.Math.Vector2Like[] = [{ x: ax, y: ay }];
      for (let i = 1; i < n; i++) {
        const k = i / n;
        const o = rnd(-amp, amp);
        pts.push({ x: ax + (bx - ax) * k + nx * o, y: ay + (by - ay) * k + ny * o });
      }
      pts.push({ x: bx, y: by });
      return pts;
    };
    /** punto al azar sobre el borde (sin las esquinas redondeadas) */
    const edge = () => {
      const s = Phaser.Math.Between(0, 3);
      if (s === 0) return { x: rnd(x + r, x + w - r), y, s };
      if (s === 1) return { x: rnd(x + r, x + w - r), y: y + h, s };
      if (s === 2) return { x, y: rnd(y + r, y + h - r), s };
      return { x: x + w, y: rnd(y + r, y + h - r), s };
    };
    let bolts: Phaser.Types.Math.Vector2Like[][] = [];
    let born = 0;
    let nextAt = this.time.now + Phaser.Math.Between(200, 800);
    const spawn = (now: number) => {
      bolts = [];
      // rayo que entra desde el borde hacia el centro, con una rama
      const a = edge();
      const k = rnd(0.35, 0.6);
      const bx = a.x + (x + w / 2 + rnd(-w * 0.2, w * 0.2) - a.x) * k;
      const by = a.y + (y + h / 2 + rnd(-h * 0.2, h * 0.2) - a.y) * k;
      const main = jag(a.x, a.y, bx, by, 7, 9);
      bolts.push(main);
      const m = main[Phaser.Math.Between(2, 4)];
      bolts.push(jag(m.x!, m.y!, m.x! + rnd(-40, 40), m.y! + rnd(-40, 40), 4, 6));
      // chisporroteo a lo largo del marco
      const e = edge();
      const span = rnd(40, 90);
      const horiz = e.s < 2;
      const ex = horiz ? Phaser.Math.Clamp(e.x + span, x + r, x + w - r) : e.x;
      const ey = horiz ? e.y : Phaser.Math.Clamp(e.y + span, y + r, y + h - r);
      bolts.push(jag(e.x, e.y, ex, ey, 6, 5));
      born = now;
      nextAt = now + Phaser.Math.Between(500, 1300);
    };
    const LIFE = 170;
    const tw = this.tweens.add({
      targets: { t: 0 },
      t: 1,
      duration: 1000,
      repeat: -1,
      onUpdate: () => {
        if (!g.active) {
          tw.remove();
          return;
        }
        if (!c.visible) return; // fuera de pantalla: no se redibuja
        const now = this.time.now;
        if (now >= nextAt) spawn(now);
        const age = now - born;
        g.clear();
        if (age > LIFE || !bolts.length) return;
        const a = age < 50 ? 1 : age < 90 ? 0.3 : 1 - (age - 90) / (LIFE - 90); // destello, parpadeo y se apaga
        g.lineStyle(5, 0xff4a2a, 0.5 * a).strokeRoundedRect(x, y, w, h, r); // el aro se enciende
        for (const p of bolts) {
          g.lineStyle(7, 0xff1a0a, 0.3 * a).strokePoints(p, false);
          g.lineStyle(3, 0xff4a2a, 0.95 * a).strokePoints(p, false);
          g.lineStyle(1.2, 0xffe0d8, a).strokePoints(p, false);
        }
      },
    });
    this.cardTweens.push(tw);
  }

  private pill(x: number, y: number, w: number, label: string, color: number, textColor: string) {
    const c = this.add.container(x, y);
    const g = bakeGraphics(this, `${SHOP_BAKE}pill-${w.toFixed(1)}-${color}`, { x0: -w / 2 - 6, y0: -30, w: w + 12, h: 66 }, 2, (b) => {
      b.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -24 - 3, w + 6, 54, 16);
      b.fillStyle(color, 1).fillRoundedRect(-w / 2, -24, w, 48, 14);
    });
    c.add(g);
    const t = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '19px', color: textColor }).setOrigin(0.5).setLetterSpacing(1);
    fitText(t, w - 16);
    c.add(t);
    return c;
  }

  /** Fila de `n` tarjetas bloqueadas (contenido que aún no existe). Devuelve la y siguiente, ya con el aire hasta la sección que sigue. */
  /* sin uso por ahora (todas las filas tienen contenido): se deja disponible */
  soonRow(W: number, y: number, n: number, gap: number) {
    const h = 170;
    const w = (W - 60 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) this.soonCard(30 + i * (w + gap), y, w, h);
    return y + h + 52;
  }

  /** Tarjeta bloqueada "PRÓXIMAMENTE": candado y etiqueta, sin precio ni compra. */
  private soonCard(x: number, y: number, w: number, h: number) {
    const c = this.add.container(0, 0);
    this.body.add(c);
    c.add(this.card(x, y, w, h, { line: 0x2c3d66, glow: 0 }));
    const lk = this.add.graphics({ x: x + w / 2, y: y + h * 0.4 });
    lk.lineStyle(7, 0x5d73a6, 1).beginPath().arc(0, -8, 14, Math.PI, 0).strokePath();
    lk.lineBetween(-14, -8, -14, 2).lineBetween(14, -8, 14, 2);
    lk.fillStyle(0x5d73a6, 1).fillRoundedRect(-24, 0, 48, 36, 8);
    lk.fillStyle(NAVY, 1).fillCircle(0, 15, 5).fillRect(-2, 15, 4, 10);
    c.add(lk);
    const t = this.add.text(x + w / 2, y + h - 38, 'PRÓXIMAMENTE', { fontFamily: FONT, fontSize: '16px', color: '#7f93bf' }).setOrigin(0.5).setLetterSpacing(1);
    fitText(t, w - 16);
    c.add(t);
  }

  /** Panel con el lenguaje del menú (igual que PERSONAJE). */
  private card(x: number, y: number, w: number, h: number, opts: { line?: number; glow?: number; r?: number; rarity?: ItemRarity } = {}) {
    const { line = NEON, glow = 0.18, r = 20, rarity } = opts;
    // (17-11-2026) fondo ESTÁTICO: se pinta una vez en una textura (por tamaño y estilo) y se muestra como imagen. Como Graphics se
    // recorría entero en cada fotograma (≈20 rectángulos redondeados por tarjeta) y la Tienda se pegaba.
    const PAD = 36; // sombra, brillo exterior, gemas y corona asoman por fuera del rectángulo
    const key = `${SHOP_BAKE}card-${w.toFixed(1)}x${h.toFixed(1)}-${line}-${glow}-${r}-${rarity ?? ''}`;
    const img = bakeGraphics(this, key, { x0: -PAD, y0: -PAD, w: w + PAD * 2, h: h + PAD * 2 }, 1.5, (g) => {
      g.fillStyle(0x000000, 0.35).fillRoundedRect(3, 5, w, h, r);
      if (glow && !rarity) g.lineStyle(8, line, glow).strokeRoundedRect(0, 0, w, h, r);
      g.fillStyle(NAVY, 0.94).fillRoundedRect(0, 0, w, h, r);
      g.fillStyle(0x1b2d5c, 0.45).fillRoundedRect(3, 3, w - 6, Math.min(h * 0.45, 40), { tl: r - 3, tr: r - 3, bl: 0, br: 0 });
      if (rarity) {
        // (16-11-2026) con rareza, su marco (con relieve, fondo teñido y gemas) reemplaza al borde de la tarjeta; lo equipado, aro blanco por fuera
        drawRarityFrame(g, 0, 0, w, h, r, rarity, true);
        if (line === 0xffffff) g.lineStyle(3, 0xffffff, 0.95).strokeRoundedRect(-6, -6, w + 12, h + 12, r + 5);
      } else g.lineStyle(3, line, 1).strokeRoundedRect(0, 0, w, h, r);
    });
    return img.setPosition(x - PAD, y - PAD);
  }

  /** Título de sección con su línea a cada lado; con `info`, un (i) a la derecha del texto abre su explicación. */
  /** `rot`: categoría que rota → contador de las ofertas a la derecha, en la misma fila (si no hay otros que mostrar, no sale). */
  private sectionTitle(W: number, y: number, label: string, info?: Info, rot?: { kind: ItemKind; now: number }, pill = false) {
    const ms = rot ? offersChangeIn(rot.kind, rot.now) : null;
    // con contador, el título se centra en lo que queda a la izquierda de la píldora
    const x1 = pill ? W - 30 - 184 - 14 : ms !== null ? W - 30 - ShopScene.ROT_PILL_W - 14 : W - 40;
    const t = this.add.text(W / 2, y, label, { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(3);
    const iconGap = 12;
    const iconD = 32;
    const extra = info ? iconGap + iconD : 0;
    // título largo + contador: se encoge para no tocar la píldora
    const room = x1 - 40 - extra - 24;
    if (t.width > room) t.setScale(room / t.width);
    // texto + icono centrados juntos; con contador a la derecha, el t?tulo parte a la IZQUIERDA (21-11-2026, usuario)
    const left = ms !== null || pill ? 40 : (40 + x1) / 2 - (t.displayWidth + extra) / 2;
    t.setX(left + t.displayWidth / 2);
    const right = left + t.displayWidth + extra;
    const g = this.add.graphics();
    g.lineStyle(2, NEON, 0.7);
    if (left - 18 > 40) g.lineBetween(40, y, left - 18, y);
    if (x1 > right + 18) g.lineBetween(right + 18, y, x1, y);
    this.body.add([g, t]);
    if (info) this.body.add(this.infoButton(left + t.displayWidth + iconGap + iconD / 2, y, info));
    if (rot && ms !== null) this.rotationPill(W, y, rot.kind, ms);
  }

  private backButton(x: number, y: number, onClick: () => void) {
    const c = this.add.container(x, y);
    const s = 64;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-s / 2 + 3, -s / 2 + 5, s, s, 18);
    g.fillStyle(NAVY, 0.94).fillRoundedRect(-s / 2, -s / 2, s, s, 18);
    g.lineStyle(3, NEON, 1).strokeRoundedRect(-s / 2, -s / 2, s, s, 18);
    g.lineStyle(6, 0xffffff, 1).beginPath().moveTo(6, -13).lineTo(-8, 0).lineTo(6, 13).strokePath();
    c.add(g);
    c.setSize(s, s).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      onClick();
    });
  }

  private toast(msg: string) {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add.text(W / 2, H * 0.5, msg, { ...textStyle(24), align: 'center', wordWrap: { width: W - 80 } }).setOrigin(0.5).setDepth(9000).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 200 });
    this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 300, onComplete: () => t.destroy() });
  }
}

type Pt = { x: number; y: number };

/** Contorno de un rectángulo redondeado como polígono convexo (sentido horario en pantalla). */
function roundedPoly(x: number, y: number, w: number, h: number, r: number, seg = 5): Pt[] {
  const pts: Pt[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2); // arriba-derecha
  corner(x + w - r, y + h - r, 0); // abajo-derecha
  corner(x + r, y + h - r, Math.PI / 2); // abajo-izquierda
  corner(x + r, y + r, Math.PI); // arriba-izquierda
  return pts;
}

/** Recorta el polígono `subject` contra el polígono convexo `clip` (Sutherland–Hodgman). */
function clipConvex(subject: Pt[], clip: Pt[]): Pt[] {
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    // dentro = a la derecha de a→b en coordenadas de pantalla (y hacia abajo, contorno horario)
    const side = (p: Pt) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const cut = (p: Pt, q: Pt): Pt => {
      const sp = side(p);
      const t = sp / (sp - side(q));
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    };
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j];
      const q = input[(j + 1) % input.length];
      const pin = side(p) >= 0;
      const qin = side(q) >= 0;
      if (pin) out.push(p);
      if (pin !== qin) out.push(cut(p, q));
    }
  }
  return out;
}
