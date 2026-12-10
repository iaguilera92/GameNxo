import { installTapSound, uiSound } from '../fx/uiSound';
import { awaitOp, playOp } from '../net/gameOps';
import { releaseSceneTexturesOnExit } from '../ui/sceneTextures';
import Phaser from 'phaser';
import { drawCardShine } from '../ui/shapes';
import { FONT, restartOnResize, textStyle } from '../ui/theme';
import { stadiumBg } from '../ui/ui';
import { fitText } from '../ui/fitText';
import { commit, getPlayer, onPlayerChange } from '../domain/playerStore';
import { bpSeasonInfo } from '../domain/battlePassConfig';
import { totalPlayed } from '../logic/Stats';
import { isDevMode } from '../domain/devMode';
import { GUIDE, guidedStep } from '../domain/tutorial';
import { isUnlocked } from '../domain/unlocks';
import { markTutorialSeen } from '../domain/operations';
import { guideFocus } from '../ui/guideFocus';
import { BP_SEASON, BP_TIERS, type BpReward, type BpTrack, bpBonusSpinIndex, bpCanClaim, bpLevel, syncSeason } from '../domain/battlePass';
import type { PlayerState } from '../domain/player';
import { type ChargeFxId, chargeFxDef } from '../domain/chargeFx';
import type { EmoteKind } from '../domain/emotes';
import { EMOTE_ANIM, emoteTexture, ensureEmoteAnims, queueEmoteArt } from '../ui/Emotes';
import { styleLook } from '../ui/styleLook';
import { passiveOf } from '../domain/characterPassives';
import { openPassiveDialog } from '../ui/passiveInfo';
import { CHAR_COLOR_LIST, COLOR_SKINS, charColorItem, parseCharColorItem } from '../domain/charColors';
import { CHEST } from '../domain/chest';
import { playChestEvolve } from '../ui/chestEvolve';
import { mysteryIcon } from '../ui/mysteryIcon';
import { CHEST_TEX, WHEEL_FRAME, chestImage, drawChestIcon, drawWheelFace } from '../ui/wheelArt';
import { passPortrait, queuePassPortraits } from '../characters/passPortrait';
import { addPortrait, portraitDef } from '../characters/portrait';
import type { SkinId } from '../characters/skins';
import { applyCharColor } from '../fx/CharColorFx';

/**
 * PASE DE BATALLA a pantalla completa (estilo Clash Royale): cabecera con el nivel y el escudo del Premium, y debajo la
 * lista de niveles en dos franjas a todo el ancho, GRATIS (azul, izquierda) y PREMIUM (dorada, derecha), con el número
 * de nivel en un rombo entre las dos. Arrastrar desplaza la lista. Reclamar se valida y guarda en domain/battlePass (una
 * sola vez por premio).
 *
 * Rendimiento: solo existen las filas que se ven (más una de margen). Al desplazar, la lista solo se mueve; las filas que
 * entran se crean y las que salen se destruyen junto con sus animaciones. El estado del jugador se calcula una vez por
 * cambio (no en cada movimiento del dedo).
 */
const NAVY = 0x0b1733;
const NEON = 0x3a7bff;
const GOLD = 0xffc42e;
/** alto de una fila de nivel; la del último nivel (el personaje nuevo) mide el doble */
const ROW_H = 200;
/** (03-12-2026, usuario) la primera fila (XP) un poco más alta: las pestañas GRATIS / PREMIUM se montan sobre ella */
const FIRST_EXTRA = 34;
/** alto de la fila del bonus final (ruleta) */
const BONUS_H = 252; // (18-11-2026, usuario) más alta (antes 140); (21-11-2026, usuario) otra vez más alta (antes 210): la card se sentía apretada
/** alto de la cabecera (la lista empieza aquí; el escudo del Premium se monta un poco sobre ella) */
/**
 * (03-12-2026, usuario) la cabecera sigue las medidas del MOCKUP del PASE DE TEMPORADA (397 x 221 px) escaladas al ancho de la pantalla
 * (hasta 1,8x); su alto es el de la lista.
 */
const headScale = (W: number) => Math.min(W / 397, 1.8);
const headH = (W: number) => Math.round(221 * headScale(W));
/** piezas del arte del PASE DE TEMPORADA (texturas 'pase-<pieza>') */
const PASS_ART = ['pestanas', 'ticket', 'card', 'barra-hueco', 'barra-relleno', 'escudo', 'laurel-izq', 'laurel-der', 'pill'] as const;
const MONTHS = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
/** Tras los niveles se muestra el bonus. */
const LAST_ROW = BP_TIERS + 1;

const STYLE_SWATCH: Record<string, number> = {
  'style:red': 0xff4f5e,
  'style:green': 0x62d935,
  'style:gold': 0xffc42e,
  'style:classic': 0x3a8bff,
  // estilos de color del personaje (Claude, domain/charColors.ts): muestra del color de su ropa
  ...Object.fromEntries(CHAR_COLOR_LIST.map((c) => [`color:${c.id}`, c.color])),
  // (19-11-2026) colores POR PERSONAJE (`color:<id>:<skin>`)
  ...Object.fromEntries(CHAR_COLOR_LIST.flatMap((c) => COLOR_SKINS.map((sk) => [charColorItem(c.id, sk), c.color]))),
};

/** Una fila creada: su contenedor y las animaciones que hay que parar al quitarla. */
type RowView = { c: Phaser.GameObjects.Container; tweens: Phaser.Tweens.Tween[] };

export class BattlePassScene extends Phaser.Scene {
  private list!: Phaser.GameObjects.Container;
  private top!: Phaser.GameObjects.Container;
  private listTop = 0;
  private listH = 0;
  private scrollMin = 0;
  private dragging = false;
  private dragFrom = 0;
  private dragOffset = 0;
  private moved = 0;
  private listOffset = 0;
  private bottomIndicator?: Phaser.GameObjects.Text;
  private bottomArrowGraphics?: Phaser.GameObjects.Graphics;
  /** filas creadas (solo las visibles) */
  private rows = new Map<number, RowView>();
  /** animaciones de la fila que se está creando (las recoge `loop`) */
  private building: Phaser.Tweens.Tween[] | null = null;
  /** estado del pase calculado una vez por cambio */
  private st!: { s: PlayerState; level: number; progress: number };
  /** ancho de la franja GRATIS (la PREMIUM ocupa el resto) */
  private leftW = 0;
  /** giro del minutero del reloj de "Quedan N días" (se rehace con la cabecera) */
  private clockTw?: Phaser.Tweens.Tween;

  constructor() {
    super('BattlePass');
  }

  preload() {
    releaseSceneTexturesOnExit(this); // (25-11-2026) sus imágenes propias se liberan al salir (ui/sceneTextures.ts)
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (!this.textures.exists('pase-fondo')) this.load.image('pase-fondo', 'assets/fondo-pase.webp'); // (03-12-2026, usuario) fondo del PASE
    if (!this.textures.exists(WHEEL_FRAME.key)) this.load.image(WHEEL_FRAME.key, 'assets/ruleta-frame.webp'); // (26-11-2026) la ruleta del menú
    if (!this.textures.exists('battle-pass-insignia')) this.load.image('battle-pass-insignia', 'assets/insignia-pase-batalla.webp');
    // (03-12-2026, usuario) arte del PASE DE TEMPORADA (assets/pase/, de art/pase/ con tools/build-pass-art.mjs)
    for (const k of PASS_ART) if (!this.textures.exists(`pase-${k}`)) this.load.image(`pase-${k}`, `assets/pase/${k}.webp`);
    // retrato de Mai: ya lo carga BootScene (characters/portrait.ts); solo se descarga si falta (1,3 MB)
    queuePassPortraits(this);
    for (const skin of new Set([...COLOR_SKINS, getPlayer().equipped.skin])) {
      const portrait = portraitDef(skin);
      if (portrait && !passPortrait(skin) && !this.textures.exists(portrait.key)) this.load.image(portrait.key, portrait.file);
    }
    queueEmoteArt(this.load); // premios: emotes (miniaturas de ~32 KB)
    // (16-11-2026) premio de 1 DINERO: un solo billete (assets/dinero-virtual-1.webp, sin fondo; original con croma magenta en dinero-virtual.webp)
    if (!this.textures.exists('bp-cash-1')) this.load.image('bp-cash-1', 'assets/dinero-virtual-1.webp');
    // premios de 2 a 4 DINERO: fardo chico (assets/dinero-fardo-chico.webp, sin fondo; original con croma magenta en dinero-virtual-2.webp)
    if (!this.textures.exists('bp-cash-pack')) this.load.image('bp-cash-pack', 'assets/dinero-fardo-chico.webp');
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    if (!isUnlocked('pass', getPlayer().level) || bpSeasonInfo().over) {
      this.scene.start('Menu');
      return;
    }
    restartOnResize(this);
    installTapSound(this); // clic de interfaz en cada botón / diálogo
    // (08-12-2026, usuario) lo cobrado aquí se ve SUMARSE en los contadores del menú al volver (MenuScene, 'menu.passGain')
    if (!this.registry.has('pass.start')) this.registry.set('pass.start', { coins: getPlayer().coins, gems: getPlayer().gems });
    this.cameras.main.fadeIn(200, 0, 0, 0);
    // (03-12-2026, usuario) fondo propio del pase (fondo-pase.webp) cubriendo la pantalla
    if (this.textures.exists('pase-fondo')) {
      const fb = this.add.image(W / 2, H / 2, 'pase-fondo');
      fb.setScale(Math.max(W / fb.width, H / fb.height));
    } else stadiumBg(this, 0.6);
    // temporada al día (si cambió, el pase empieza de cero)
    commit((s) => ({ ok: true as const, state: syncSeason(s) }));
    this.rows.clear();
    this.leftW = Math.round(W * 0.47); // GRATIS 47 % · PREMIUM 53 % (03-12-2026: donde se unen las pestañas del dibujo)

    // lista: de la cabecera al borde de abajo, recortada
    // (03-12-2026, usuario: "espacios entre las pestañas y las cards") la lista empieza DEBAJO de las pestañas, que se montan sobre las
    // cards (la cabecera va encima, depth 100): el borde de abajo de las pestañas (pestanas.webp, y ~132 de 158) queda dentro de la 1.ª fila
    this.listTop = Math.round(headH(W) - 26 * (W / 1002));
    this.listH = H - this.listTop;
    this.list = this.add.container(0, this.listTop);
    const maskG = this.make.graphics({}, false);
    maskG.fillStyle(0xffffff).fillRect(0, this.listTop, W, this.listH);
    this.list.setMask(maskG.createGeometryMask());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => maskG.destroy());

    // cabecera (encima de la lista: el escudo del Premium se monta sobre las primeras filas)
    this.top = this.add.container(0, 0).setDepth(100);
    this.backBtn = this.backButton(54, 64, () => {
      const st = this.registry.get('pass.start') as { coins: number; gems: number } | undefined;
      this.registry.remove('pass.start');
      if (st) this.registry.set('menu.passGain', { coins: Math.max(0, getPlayer().coins - st.coins), cash: Math.max(0, getPlayer().gems - st.gems) });
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    });
    this.refreshState();
    this.buildTop();
    this.setupScroll();
    this.addBottomButton();
    // al abrir: la lista empieza en tu nivel actual
    this.listOffset = Phaser.Math.Clamp(this.rowTop(Math.max(0, this.st.level - 1)), 0, -this.scrollMin);
    // (26-11-2026, usuario) nivel 5, guía del PASE: arriba (los premios juntados) y aviso COBRA TUS PREMIOS
    this.passGuide = !isDevMode() && guidedStep(getPlayer().level, getPlayer().tutorial) === 'pass';
    if (this.passGuide) this.listOffset = 0;
    this.ensureRows();
    this.refreshBottomControl();

    const off = onPlayerChange(() => {
      this.refreshState();
      this.buildTop();
      this.rebuildRows();
      this.tickPassGuide();
    });
    this.tickPassGuide();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off();
      this.clearRows();
    });
  }

  /** (26-11-2026, usuario) guía del nivel 5: cobrar los premios GRATIS juntados y volver al menú */
  private passGuide = false;
  private passGuideText?: Phaser.GameObjects.Text;
  private freeToClaim() {
    const s = syncSeason(getPlayer() as PlayerState);
    const lvl = bpLevel(s.bp.xp).level;
    let n = !s.bp.welcomeFreeClaimed && (totalPlayed() > 0 || s.bp.xp > 0) ? 1 : 0;
    for (let t = 1; t <= lvl; t++) if (!s.bp.free.includes(t)) n++;
    return n;
  }
  private tickPassGuide() {
    if (!this.passGuide || !this.sys.isActive()) return;
    if (this.freeToClaim() > 0) {
      this.passGuideText ??= this.add.text(this.scale.width / 2, this.scale.height - 150, 'TOCA ¡RECLAMAR! EN CADA PREMIO', { fontFamily: FONT, fontSize: '28px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 7, align: 'center', wordWrap: { width: this.scale.width - 40 } }).setOrigin(0.5).setDepth(8000);
      return;
    }
    // todo cobrado: VUELVE AL MENÚ (la guía sigue con la TIENDA)
    this.passGuide = false;
    this.passGuideText?.destroy();
    this.passGuideText = undefined;
    commit((s) => markTutorialSeen(s, GUIDE.pass));
    guideFocus(this, { x: 54, y: 64, w: 78, h: 78 }, 'VUELVE AL MENÚ', { textDy: 34 });
  }

  /** Estado del pase y límites del desplazamiento (una vez por cambio). */
  private refreshState() {
    const s = syncSeason(getPlayer() as PlayerState);
    const { level, progress } = bpLevel(s.bp.xp);
    this.st = { s, level, progress };
    this.scrollMin = Math.min(0, this.listH - this.rowTop(LAST_ROW) - BONUS_H - 90);
  }

  // ================================================================ cabecera
  private buildTop() {
    const W = this.scale.width;
    this.top.removeAll(true);
    const { s } = this.st;
    const { level, into, progress } = bpLevel(s.bp.xp);
    const done = level >= BP_TIERS;

    // fondo de la cabecera
    // (03-12-2026) sin relleno: se ve el fondo del pase (solo si no cargó, el azul de antes)
    if (!this.textures.exists('pase-fondo')) {
      const bg = this.add.graphics();
      const HH = headH(W);
      bg.fillStyle(0x0d2a66, 1).fillRect(0, 0, W, HH);
      bg.fillStyle(0x163f8f, 1).fillRect(0, 0, W, HH * 0.55);
      this.top.add(bg);
    }
    const has = (k: (typeof PASS_ART)[number]) => this.textures.exists(`pase-${k}`);
    /** pieza del arte estirada a w x h (esquina arriba izquierda en x, y) */
    const art = (k: (typeof PASS_ART)[number], x: number, y: number, w: number, h: number) => this.add.image(x, y, `pase-${k}`).setOrigin(0).setDisplaySize(w, h);
    /** pieza a su proporción, centrada, de alto h */
    const artH = (k: (typeof PASS_ART)[number], x: number, y: number, h: number) => {
      const im = this.add.image(x, y, `pase-${k}`);
      return im.setScale(h / im.height);
    };
    // (03-12-2026, usuario: "no cuadran con el dibujo") todo en las medidas del MOCKUP (397 x 221) escaladas al ancho: u(n) = n px del mockup
    const k = headScale(W);
    const u = (n: number) => n * k;
    const fs = (n: number) => `${Math.round(n * k)}px`;
    const H0 = headH(W);

    // título con laureles
    const t1 = this.add.text(0, u(21), 'PASE DE ', { fontFamily: FONT, fontSize: fs(22), color: '#ffffff', stroke: '#0a1638', strokeThickness: u(4) }).setOrigin(0, 0.5);
    const t2 = this.add.text(0, u(21), 'TEMPORADA', { fontFamily: FONT, fontSize: fs(22), color: '#ffd23f', stroke: '#3a2200', strokeThickness: u(4) }).setOrigin(0, 0.5);
    const tk = Math.min(1, u(240) / (t1.width + t2.width));
    t1.setScale(tk);
    t2.setScale(tk);
    const tw0 = (t1.width + t2.width) * tk;
    t1.setX(W / 2 - tw0 / 2);
    t2.setX(W / 2 - tw0 / 2 + t1.width * tk);
    if (has('laurel-izq') && has('laurel-der')) {
      this.top.add(artH('laurel-izq', W / 2 - tw0 / 2 - u(16), u(24), u(42)));
      this.top.add(artH('laurel-der', W / 2 + tw0 / 2 + u(16), u(24), u(42)));
    }
    this.top.add([t1, t2]);
    // píldora con el mes de la temporada y los días que quedan
    const se = bpSeasonInfo();
    // (03-12-2026, usuario) la píldora del mes un poco más abajo
    if (has('pill')) this.top.add(art('pill', W / 2 - u(78), u(35), u(156), u(25)));
    this.top.add(this.add.text(W / 2, u(47.5), `${MONTHS[se.month - 1]} ${se.year}`, { fontFamily: FONT, fontSize: fs(13), color: '#ffffff', stroke: '#061431', strokeThickness: u(2.5) }).setOrigin(0.5).setLetterSpacing(1));
    // (03-12-2026, usuario) "Quedan N días" en una cajita con borde redondeado y un RELOJ que se mueve a la izquierda del texto
    const dy = u(70);
    const dt = this.add.text(0, dy, se.daysLeft <= 1 ? '¡ÚLTIMO DÍA!' : `Quedan ${se.daysLeft} días`, { fontFamily: FONT, fontSize: fs(10), color: se.daysLeft <= 3 ? '#ffb0b8' : '#dfe8ff', stroke: '#061431', strokeThickness: u(2) }).setOrigin(0, 0.5);
    const cr = u(5);
    const boxW = cr * 2 + u(5) + dt.width + u(14);
    const boxH = u(15);
    const bx0 = W / 2 - boxW / 2;
    const box = this.add.graphics();
    box.fillStyle(0x061431, 0.75).fillRoundedRect(bx0, dy - boxH / 2, boxW, boxH, boxH / 2);
    box.lineStyle(Math.max(1.5, u(1)), 0x4aa8ff, 0.9).strokeRoundedRect(bx0, dy - boxH / 2, boxW, boxH, boxH / 2);
    const ccx = bx0 + u(7) + cr;
    const clock = this.add.graphics({ x: ccx, y: dy });
    clock.fillStyle(0xdfe8ff, 1).fillCircle(0, 0, cr);
    clock.fillStyle(0x0b1f4f, 1).fillCircle(0, 0, cr * 0.72);
    clock.lineStyle(Math.max(1.5, u(0.9)), 0xdfe8ff, 1).lineBetween(0, 0, cr * 0.42, 0); // horario (quieto)
    const hand = this.add.graphics({ x: ccx, y: dy });
    hand.lineStyle(Math.max(1.5, u(0.9)), 0xffd23f, 1).lineBetween(0, 0, 0, -cr * 0.6); // minutero (gira)
    this.clockTw?.remove();
    this.clockTw = this.tweens.add({ targets: hand, angle: 360, duration: 3000, repeat: -1 });
    dt.setX(ccx + cr + u(5));
    this.top.add([box, clock, hand, dt]);

    // card del progreso (x 5..393, y 82..152) con el escudo del nivel a la izquierda (sobresale por abajo)
    if (has('card')) this.top.add(art('card', u(5), u(78), W - u(9), u(81)));
    else {
      const cg = this.add.graphics();
      cg.fillStyle(0x0b1f4f, 1).fillRoundedRect(u(5), u(82), W - u(10), u(70), u(10)).lineStyle(3, 0x3fa0ff, 1).strokeRoundedRect(u(5), u(82), W - u(10), u(70), u(10));
      this.top.add(cg);
    }
    // (03-12-2026, usuario: "el emblema está descuadrado") el escudo entero a la vista (antes se salía por la izquierda); el texto va en el
    // centro del ESCUDO del dibujo (63 % del alto: arriba está la corona), no en el centro de la imagen
    const shx = u(66); // (03-12-2026, usuario) más a la derecha y más grande, como el mockup
    const shH = u(102);
    const shTop = u(58); // (03-12-2026, usuario: "está más abajo") más arriba
    const shBody = shTop + shH * 0.56; // el NV y el nivel más arriba en el escudo
    if (has('escudo')) this.top.add(artH('escudo', shx, shTop + shH / 2, shH));
    else if (this.textures.exists('battle-pass-insignia')) this.top.add(this.add.image(shx, u(122), 'battle-pass-insignia').setDisplaySize(u(70), u(84)));
    this.top.add(this.add.text(shx, shBody - u(13), 'NV', { fontFamily: FONT, fontSize: fs(10.5), color: '#111111', stroke: '#fff0a8', strokeThickness: u(2) }).setOrigin(0.5));
    this.top.add(this.add.text(shx, shBody + u(7), String(level), { fontFamily: FONT, fontSize: fs(31), color: '#111111', stroke: '#fff0a8', strokeThickness: u(2.5) }).setOrigin(0.5));
    const bx = u(120);
    const bw = W - u(120) - u(28);
    const lvl = this.add.text(bx + bw / 2, u(104), done ? '¡PASE COMPLETADO!' : `NIVEL ${level + 1} DE ${BP_TIERS}`, { fontFamily: FONT, fontSize: fs(17), color: '#ffffff', stroke: '#061431', strokeThickness: u(3) }).setOrigin(0.5);
    fitText(lvl, bw);
    this.top.add(lvl);
    const by = u(122);
    const bh = u(26);
    const fk = done ? 1 : Math.max(0.03, progress);
    if (has('barra-hueco') && has('barra-relleno')) {
      this.top.add(art('barra-hueco', bx, by, bw, bh));
      const fill = art('barra-relleno', bx, by, bw, bh);
      fill.setCrop(0, 0, fill.width * fk, fill.height);
      this.top.add(fill);
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x05112c, 1).fillRoundedRect(bx, by, bw, bh, bh / 2);
      g.fillStyle(0xf2a51f, 1).fillRoundedRect(bx, by, Math.max(bh, bw * fk), bh, bh / 2);
      this.top.add(g);
    }
    this.top.add(this.add.text(bx + bw / 2, by + bh / 2, done ? '100%' : `${into} / ${BP_SEASON.xpPerTier}`, { fontFamily: FONT, fontSize: fs(12), color: '#ffffff', stroke: '#3a2400', strokeThickness: u(2.5) }).setOrigin(0.5));

    // pestañas sobre las columnas: (03-12-2026, usuario: "no había que cortarlas") UNA imagen con las dos, tal cual la hoja
    // (pestanas.webp, 1002 x 158: GRATIS azul x 10..490, PREMIUM dorada x 470..1000 con la corona en x ~595 y su pico abajo hasta y 148),
    // a todo el ancho; el pico de la PREMIUM llega justo al borde de la lista
    const ts = W / 1002;
    const tY = H0 - 148 * ts;
    // (04-12-2026, usuario: a los lados se veían las cards gris y esmeralda) un poco más anchas, SOLO a lo ancho (mismo alto): los
    // bordes redondeados de afuera (x 4..12 y 992..997 del dibujo) quedan justo fuera y el cuerpo de las pestañas llega al borde
    const TX0 = 12;
    const TX1 = 992;
    const tsx = W / (TX1 - TX0);
    const ax = (n: number) => (n - TX0) * tsx;
    const ay = (n: number) => tY + n * ts;
    if (has('pestanas')) this.top.add(this.add.image(ax(0), tY, 'pase-pestanas').setOrigin(0).setScale(tsx, ts));
    if (has('ticket')) this.top.add(artH('ticket', ax(100), ay(66), 64 * ts));
    const fr = this.add.text(ax(150), ay(66), 'PASE GRATIS', { fontFamily: FONT, fontSize: fs(14.5), color: '#ffffff', stroke: '#061431', strokeThickness: u(2.5) }).setOrigin(0, 0.5);
    fitText(fr, ax(470) - ax(150));
    this.top.add(fr);
    const ptx = ax(670);
    const pMid = ay(64);
    const pw0 = Math.min(ax(1000), W) - ptx;
    if (s.bp.premium) {
      const p1 = this.add.text(ptx, pMid - u(8), 'PASE PREMIUM', { fontFamily: FONT, fontSize: fs(12.5), color: '#ffffff', stroke: '#5a3200', strokeThickness: u(3) }).setOrigin(0, 0.5);
      fitText(p1, pw0 - u(6));
      this.top.add(p1);
      this.top.add(this.add.text(ptx + p1.displayWidth / 2, pMid + u(8), '¡ACTIVO!', { fontFamily: FONT, fontSize: fs(12.5), color: '#ffe066', stroke: '#5a3200', strokeThickness: u(3) }).setOrigin(0.5));
    } else {
      const p1 = this.add.text(ptx, pMid - u(9), 'PASE PREMIUM', { fontFamily: FONT, fontSize: fs(12), color: '#ffffff', stroke: '#5a3200', strokeThickness: u(3) }).setOrigin(0, 0.5);
      fitText(p1, pw0 - u(6));
      this.top.add(p1);
      const bw2 = Math.min(pw0 * 0.8, u(100));
      this.top.add(this.priceButton(ptx + p1.displayWidth / 2, pMid + u(10), bw2, u(20), BP_SEASON.premiumRealPrice, () => this.buyPremium()));
    }
  }

  // ================================================================ filas (solo las visibles)
  /** y (dentro de la lista) donde empieza cada fila: todas miden ROW_H salvo la del último nivel (el doble). */
  private rowTop(row: number) {
    return row * ROW_H + (row > 0 ? FIRST_EXTRA : 0) + (row > BP_TIERS ? ROW_H : 0);
  }

  private rowHeight(row: number) {
    return row === 0 ? ROW_H + FIRST_EXTRA : row === BP_TIERS ? ROW_H * 2 : row === LAST_ROW ? BONUS_H : ROW_H;
  }

  /** Crea las filas que entran en pantalla (con una fila de margen) y destruye las que salen. La lista solo se mueve. */
  private ensureRows() {
    const from = this.listOffset - ROW_H;
    const to = this.listOffset + this.listH + ROW_H;
    for (let row = 0; row <= LAST_ROW; row++) {
      const y0 = this.rowTop(row);
      const inView = y0 + this.rowHeight(row) > from && y0 < to;
      const have = this.rows.get(row);
      if (inView && !have) this.rows.set(row, this.buildRow(row));
      else if (!inView && have) this.dropRow(row);
    }
    this.list.y = this.listTop - this.listOffset;
  }

  private dropRow(row: number) {
    const r = this.rows.get(row);
    if (!r) return;
    for (const t of r.tweens) t.remove();
    r.c.destroy(true);
    this.rows.delete(row);
  }

  private clearRows() {
    for (const row of [...this.rows.keys()]) this.dropRow(row);
  }

  /** Tras reclamar / comprar: se rehacen solo las filas visibles. */
  private rebuildRows() {
    this.clearRows();
    this.listOffset = Phaser.Math.Clamp(this.listOffset, 0, -this.scrollMin);
    this.ensureRows();
  }

  /** Animación en bucle de la fila que se está creando (se para al quitar la fila). */
  private loop(cfg: Phaser.Types.Tweens.TweenBuilderConfig) {
    const t = this.tweens.add(cfg);
    this.building?.push(t);
    return t;
  }

  private buildRow(row: number): RowView {
    const W = this.scale.width;
    const tweens: Phaser.Tweens.Tween[] = [];
    this.building = tweens;
    const h = this.rowHeight(row);
    const c = this.add.container(0, this.rowTop(row));
    this.list.add(c);
    const { s, level } = this.st;
    const L = this.leftW;

    if (row === LAST_ROW) {
      c.add(this.bonusCard(W / 2, h / 2, W - 48, h - 24, s, level));
      this.building = null;
      return { c, tweens };
    }

    // franjas de fondo: más vivas en los niveles alcanzados
    // (16-11-2026) la fila XP (bienvenida) se ve apagada, como las bloqueadas, hasta jugar la primera partida
    const welcomeLocked = row === 0 && !(totalPlayed() > 0 || s.bp.xp > 0);
    const reached = (row === 0 && !welcomeLocked) || (row > 0 && level >= row);
    const bg = this.add.graphics();
    // columna GRATIS: azul pizarra apagado (no compite con la premium), con un leve degradado
    const [fT, fB] = reached ? [0x3f5f8f, 0x2c4670] : [0x283a5c, 0x1c2a45];
    bg.fillGradientStyle(fT, fT, fB, fB, 1).fillRect(0, 0, L, h);
    // columna PREMIUM: esmeralda en degradado (claro arriba, profundo abajo) y brillante
    const [pT, pB] = reached ? [0x3fe0a0, 0x0c8a57] : [0x1d8f63, 0x0a4f36];
    bg.fillGradientStyle(pT, pT, pB, pB, 1).fillRect(L, 0, W - L, h);
    bg.fillStyle(0xffffff, reached ? 0.08 : 0.04).fillRect(0, 0, L, h * 0.3);
    bg.fillStyle(0xffffff, reached ? 0.16 : 0.07).fillRect(L, 0, W - L, h * 0.32);
    // franjas de brillo en diagonal sobre la esmeralda
    bg.fillStyle(0xffffff, reached ? 0.1 : 0.05);
    for (const fx of [0.3, 0.72]) {
      const sx0 = L + (W - L) * fx;
      bg.fillPoints([{ x: sx0, y: 0 }, { x: sx0 + 36, y: 0 }, { x: sx0 - 30, y: h }, { x: sx0 - 66, y: h }], true);
    }
    bg.fillStyle(0x16233d, 1).fillRect(0, h - 4, L, 4);
    bg.fillStyle(0x05432b, 1).fillRect(L, h - 4, W - L, 4);
    // (03-12-2026, usuario) línea dorada continua por el centro (une los rombos de nivel)
    bg.fillStyle(0x3a2400, 1).fillRect(L - 7, 0, 14, h);
    bg.fillStyle(reached ? GOLD : 0xb08a2a, 1).fillRect(L - 5, 0, 10, h);
    bg.fillStyle(0xffffff, reached ? 0.35 : 0.18).fillRect(L - 5, 0, 3, h);
    c.add(bg);
    // destello que titila en la esmeralda (solo en las filas visibles: se para al salir)
    if (reached) {
      const st = this.add.star(L + (W - L) * (0.15 + ((row * 37) % 70) / 100), h * 0.2, 4, 3, 9, 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
      c.add(st);
      this.loop({ targets: st, alpha: { from: 0.1, to: 1 }, scale: { from: 0.5, to: 1.2 }, angle: 45, duration: 900, delay: (row * 230) % 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // premios: GRATIS a la izquierda, PREMIUM a la derecha (el rombo del nivel va en la unión)
    this.rewardCell(c, row, 'free', 0, L, h);
    this.rewardCell(c, row, 'prem', L, W - L, h);

    // rombo con el número de nivel
    const node = this.add.graphics({ x: L, y: h / 2 });
    const d = 34;
    node.fillStyle(0x3a2400, 1).fillPoints([{ x: 0, y: -d - 4 }, { x: d + 4, y: 0 }, { x: 0, y: d + 4 }, { x: -d - 4, y: 0 }], true);
    node.fillStyle(reached ? GOLD : 0x7a86a6, 1).fillPoints([{ x: 0, y: -d }, { x: d, y: 0 }, { x: 0, y: d }, { x: -d, y: 0 }], true);
    node.fillStyle(0xffffff, 0.3).fillPoints([{ x: 0, y: -d }, { x: d, y: 0 }, { x: 0, y: 0 }, { x: -d, y: 0 }], true);
    c.add(node);
    c.add(this.add.text(L, h / 2, row === 0 ? 'XP' : String(row), { fontFamily: FONT, fontSize: row === 0 ? '20px' : '32px', color: reached ? '#3a2400' : '#1c2440' }).setOrigin(0.5));
    if (welcomeLocked) {
      // aviso en UNA fila, entre las dos celdas y a la altura del rombo XP (centro de la fila), que late para que se lea
      const note = this.add.text(0, h / 2, 'JUEGA UNA PARTIDA PARA DESBLOQUEAR', { fontFamily: FONT, fontSize: '25px', color: '#ffe36b', stroke: '#06122e', strokeThickness: 6 }).setOrigin(0.5);
      fitText(note, W - 40);
      note.x = W / 2; // centrado en el ancho de las DOS celdas (el rombo está en la unión, más a la izquierda)
      c.add(note);
      const s0 = note.scale;
      this.loop({ targets: note, scale: { from: s0 * 0.94, to: s0 * 1.08 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    this.building = null;
    return { c, tweens };
  }

  /** Celda de un premio: icono grande centrado, nombre debajo y su estado (reclamar / reclamado / bloqueado). */
  private rewardCell(c: Phaser.GameObjects.Container, row: number, track: BpTrack, x: number, w: number, h: number) {
    const { s } = this.st;
    const welcome = row === 0;
    const reward = welcome ? BP_SEASON.welcome[track] : BP_SEASON.tiers[row - 1][track];
    // (16-11-2026, usuario) la fila XP (bienvenida) se desbloquea al jugar la PRIMERA partida (antes era gratis de inmediato)
    const welcomeLocked = welcome && !(totalPlayed() > 0 || s.bp.xp > 0);
    const err = welcome
      ? (track === 'prem' && !s.bp.premium ? 'not_premium' : (track === 'free' ? s.bp.welcomeFreeClaimed : s.bp.welcomePremClaimed) ? 'already_claimed' : welcomeLocked ? 'locked' : null)
      : bpCanClaim(s, track, row);
    const claimed = err === 'already_claimed';
    const ready = err === null;
    const prem = track === 'prem';
    const needPrem = prem && !s.bp.premium;
    // el regalo, centrado en la celda (el rombo del nivel ocupa ~34 px del borde de la unión)
    const cx = prem ? x + 34 + (w - 34) / 2 : x + (w - 34) / 2;
    const cy = h / 2;

    // el personaje del Pase explica su PASIVA (franja de arriba con el icono i); su zona táctil debe quedar encima de la celda entera (más abajo)
    let passiveZone: Phaser.GameObjects.Zone | null = null;
    const heroPortrait = reward.kind === 'character' ? passPortrait(reward.skin) : undefined;
    if (row === BP_TIERS && reward.kind === 'character' && heroPortrait && this.textures.exists(heroPortrait.key)) passiveZone = this.characterCell(c, cx, cy, w - 50, h, prem, reward);
    else {
      const iy = cy - 22;
      if (ready) {
        // listo para reclamar: halo que late detrás del icono
        const glow = this.add.circle(cx, iy, 54, 0xffffff, 0.35).setBlendMode(Phaser.BlendModes.ADD);
        c.add(glow);
        this.loop({ targets: glow, scale: { from: 0.85, to: 1.15 }, alpha: { from: 0.5, to: 0.15 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const cashKey = reward.kind !== 'cash' ? null : reward.amount === 1 ? 'bp-cash-1' : reward.amount < 10 ? 'bp-cash-pack' : null;
      const coinKey = reward.kind === 'coins' ? 'coin-1' : reward.kind === 'coins2v2' ? 'coin-2v2' : null;
      const stylePortrait = this.rewardStylePortrait(reward, cx, iy, 100);
      if (stylePortrait) c.add(stylePortrait);
      else if (coinKey && this.textures.exists(coinKey)) {
        c.add(this.add.image(cx, iy, coinKey).setDisplaySize(84, 84));
      } else if (cashKey && this.textures.exists(cashKey)) {
        // DINERO (usuario 16-11-2026): 1 = un billete; 2 a 9 = fardo chico (18-11-2026: antes hasta 4); 10 o más, el dibujo de siempre
        c.add(this.add.image(cx, iy, cashKey).setDisplaySize(cashKey === 'bp-cash-1' ? 92 : 100, cashKey === 'bp-cash-1' ? 92 : 100));
      } else if (reward.kind === 'chest' && this.textures.exists(CHEST_TEX[0])) {
        // (21-11-2026, usuario) el COFRE es nuestra imagen (cofre-normal.webp, la de la ruleta y el menú), no el dibujo de antes
        c.add(chestImage(this, cx, iy, 108, 0));
      } else if (reward.kind === 'mystery') {
        // (05-12-2026, usuario) PREMIO OCULTO: el orbe con el "?" (ui/mysteryIcon.ts, el mismo de MAESTRÍA)
        c.add(mysteryIcon(this, cx, iy, 98));
      } else {
        const ic = this.add.graphics({ x: cx, y: iy }).setScale(1.6);
        this.drawReward(ic, reward);
        c.add(ic);
      }
      if (reward.kind === 'item' && reward.item.startsWith('emote:')) {
        const [, kind, skin] = reward.item.split(':') as [string, EmoteKind, string?];
        if (EMOTE_ANIM[kind]) this.legendEmoteArt(c, cx, iy, w, h, kind, skin);
        else {
          const key = emoteTexture(this, kind, skin ?? 'nxo'); // (09-12-2026) cada reacción es de su personaje
          if (key && this.textures.exists(key)) c.add(this.add.image(cx, iy, key).setDisplaySize(76, 76));
        }
      }
      if (reward.kind === 'character' && heroPortrait && this.textures.exists(heroPortrait.key)) c.add(this.add.image(cx, iy, heroPortrait.key).setDisplaySize(68, 88));
      const label = rewardLabel(reward);
      const t = this.add.text(cx, cy + (label.sub ? 46 : 56), label.top, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: prem ? '#04392a' : '#06122e', strokeThickness: 5 }).setOrigin(0.5);
      fitText(t, w - 50);
      c.add(t);
      if (label.sub) {
        const subtitle = this.add.text(cx, cy + 72, label.sub, { fontFamily: FONT, fontSize: '13px', color: prem ? '#d4ffea' : '#d1e3ff' }).setOrigin(0.5).setLetterSpacing(1);
        fitText(subtitle, w - 20);
        c.add(subtitle);
      }
    }

    if (claimed) {
      c.add(this.add.rectangle(x + w / 2, h / 2, w, h, 0x02060f, 0.45));
      const ok = this.add.graphics({ x: cx + 52, y: cy - 58 });
      ok.fillStyle(0x07152f, 1).fillCircle(0, 0, 20).fillStyle(0x35c85a, 1).fillCircle(0, 0, 16);
      ok.lineStyle(4, 0xffffff, 1).beginPath().moveTo(-7, 0).lineTo(-2, 6).lineTo(8, -6).strokePath();
      c.add(ok);
      return;
    }
    if (needPrem) {
      // pestaña con candado arriba de la celda (como el Pass Royale)
      // (04-12-2026, usuario) en la 1.ª fila (XP) el pico de la pestaña PREMIUM (pestanas.webp, hasta y 149; la lista empieza en
      // su y 122) tapaba el candado: ahí cuelga justo debajo del pico
      const tab = this.add.graphics({ x: cx, y: welcome ? Math.round(((149 - 122) * this.scale.width) / 1002) : 0 });
      tab.fillStyle(0x05432b, 1).fillRoundedRect(-36, -2, 72, 34, { tl: 0, tr: 0, bl: 12, br: 12 });
      tab.fillStyle(0x6fe8b4, 1).fillRoundedRect(-32, -2, 64, 30, { tl: 0, tr: 0, bl: 10, br: 10 });
      tab.lineStyle(3, 0x05432b, 1).beginPath().arc(0, 10, 6, Math.PI, 0).strokePath();
      tab.fillStyle(0x05432b, 1).fillRoundedRect(-8, 10, 16, 12, 3);
      c.add(tab);
    }
    if (!ready) {
      if (err !== 'not_premium') c.add(this.add.rectangle(x + w / 2, h / 2, w, h, 0x02060f, 0.28));
      return;
    }
    // listo: "¡RECLAMAR!" y toda la celda es táctil
    const pill = this.add.container(cx, cy - 78);
    const pg = this.add.graphics();
    pg.fillStyle(0x0a3a18, 1).fillRoundedRect(-62, -15, 124, 30, 15);
    pg.fillStyle(0x35c85a, 1).fillRoundedRect(-59, -13, 118, 26, 13);
    pill.add([pg, this.add.text(0, 0, '¡RECLAMAR!', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 4 }).setOrigin(0.5)]);
    c.add(pill);
    this.loop({ targets: pill, scale: { from: 1, to: 1.08 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const hit = this.add.zone(x + w / 2, h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', (p: Phaser.Input.Pointer) => {
      // la máscara no recorta los toques: solo dentro de la zona visible de la lista
      if (this.moved > 12 || p.y < this.listTop) return;
      if (welcome) void this.claimWelcome(track, cx, c.y + cy + this.list.y);
      else void this.claim(track, row, cx, c.y + cy + this.list.y);
    });
    c.add(hit);
    if (passiveZone) c.bringToTop(passiveZone); // la celda entera reclama, salvo la franja de la pasiva
  }

  /**
   * Celda del último nivel (el personaje nuevo): el personaje a casi todo el alto, con rayos de luz y un resplandor
   * detrás, destellos que titilan, su nombre debajo y una etiqueta (GRATIS / ESTILO ORO). (cx, cy) = centro de la celda.
   */
  private characterCell(c: Phaser.GameObjects.Container, cx: number, cy: number, w: number, h: number, prem: boolean, reward: Extract<BpReward, { kind: 'character' }>): Phaser.GameObjects.Zone | null {
    const accent = prem ? 0xfff1b8 : 0x8fd8ff;
    const pp = passPortrait(reward.skin) ?? passPortrait('mai')!;
    const box = pp.box; // caja visible del retrato (characters/passPortrait.ts)
    const vh = h * 0.68; // (16-11-2026, usuario) más grande: ya no hay franja de la PASIVA arriba
    const vw = ((box.x1 - box.x0) / (box.y1 - box.y0)) * vh;
    const feetY = cy + h * 0.24;

    const cell = this.add.container(cx, cy);
    c.add(cell);
    const rays = this.add.graphics();
    this.sunburst(rays, 0, -h * 0.12, w, h - 8, accent, 0.14);
    cell.add(rays);
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (const [k, a] of [[1.5, 0.08], [1.2, 0.1], [0.9, 0.12]] as const) glow.fillStyle(accent, a).fillEllipse(0, -h * 0.1, vw * k, vh * 0.95 * (k / 1.5 + 0.3));
    cell.add(glow);
    this.loop({ targets: glow, alpha: { from: 0.55, to: 1 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    cell.add(this.add.ellipse(0, feetY - cy + 2, vw * 0.9, 14, 0x000000, 0.35));
    const img = this.add.image(0, feetY - cy, pp.key);
    img.setOrigin(((box.x0 + box.x1) / 2) / img.width, box.y1 / img.height);
    img.setScale(vh / (box.y1 - box.y0));
    // El tramo Premium muestra el color Dorado del personaje.
    if (reward.color && (COLOR_SKINS as readonly string[]).includes(reward.skin)) applyCharColor(img, reward.color, reward.skin);
    cell.add(img);

    const spark: [number, number, number][] = [[-0.4, -0.36, 8], [0.36, -0.4, 6], [0.42, -0.06, 7], [-0.44, 0.06, 5], [0.3, 0.22, 5]];
    spark.forEach(([fx, fy, r], i) => {
      const st = this.add.star(w * fx, h * fy, 4, r * 0.35, r, 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
      cell.add(st);
      this.loop({ targets: st, alpha: { from: 0.1, to: 1 }, scale: { from: 0.5, to: 1.15 }, angle: 45, duration: 700 + i * 140, delay: i * 190, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    const name = this.add.text(0, h * 0.31, reward.name.split(' · ')[0].toUpperCase(), { fontFamily: FONT, fontSize: '40px', color: '#ffffff', stroke: prem ? '#04392a' : '#06122e', strokeThickness: 7 }).setOrigin(0.5);
    fitText(name, w - 20);
    cell.add(name);
    const def = passiveOf(reward.skin);
    const unknownPassive = reward.soon && !def;
    const tagY = h * (unknownPassive ? 0.405 : 0.42);
    const tagW = Math.min(w - 20, 170);
    const tag = this.add.graphics();
    tag.fillStyle(0x06122e, 1).fillRoundedRect(-tagW / 2 - 2, tagY - 16, tagW + 4, 32, 16);
    tag.fillStyle(prem ? GOLD : 0x2f8bff, 1).fillRoundedRect(-tagW / 2, tagY - 14, tagW, 28, 14);
    cell.add(tag);
    const tagText = this.add.text(0, tagY, characterTag(reward), { fontFamily: FONT, fontSize: '15px', color: prem ? '#3b2600' : '#ffffff' }).setOrigin(0.5);
    fitText(tagText, tagW - 12);
    cell.add(tagText);
    if (unknownPassive) {
      const pending = this.add.text(0, h * 0.473, 'PASIVA DESCONOCIDA', {
        fontFamily: FONT, fontSize: '15px', color: '#e7e1ff', stroke: '#06122e', strokeThickness: 3,
      }).setOrigin(0.5);
      fitText(pending, w - 20);
      cell.add(pending);
    }

    // PASIVA del personaje (docs/MAESTRIAS.md): (16-11-2026, usuario) sin franja ni frase: solo un icono (i) a la derecha de la etiqueta
    // (PERSONAJE NUEVO / ESTILO ORO) que abre el detalle
    if (!def) return null;
    const ix = tagW / 2 + 22;
    const info = this.add.graphics({ x: ix, y: tagY });
    info.fillStyle(0x06122e, 1).fillCircle(0, 0, 15).fillStyle(0x10224d, 1).fillCircle(0, 0, 13).lineStyle(2, 0xffffff, 0.9).strokeCircle(0, 0, 13);
    const itxt = this.add.text(ix, tagY + 1, 'i', { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);
    cell.add([info, itxt]);
    const zone = this.add.zone(ix, tagY, 44, 44).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.moved > 12 || p.y < this.listTop) return; // la máscara no recorta los toques: solo dentro de la zona visible de la lista
      openPassiveDialog(this, reward.skin);
    });
    cell.add(zone);
    return zone;
  }

  /** Rayos de luz (cuñas alternas) desde (cx, cy), recortados al rectángulo de la tarjeta (centrada en 0,0, con 4 px de margen). */
  private sunburst(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, color: number, alpha: number) {
    const R = w / 2 - 4;
    const L = -R;
    const B = h / 2 - 4;
    const T = -B;
    const TAU = Math.PI * 2;
    const norm = (a: number) => ((a % TAU) + TAU) % TAU;
    const hit = (a: number) => {
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      let t = Infinity;
      if (dx > 1e-6) t = Math.min(t, (R - cx) / dx);
      else if (dx < -1e-6) t = Math.min(t, (L - cx) / dx);
      if (dy > 1e-6) t = Math.min(t, (B - cy) / dy);
      else if (dy < -1e-6) t = Math.min(t, (T - cy) / dy);
      return { x: cx + dx * t, y: cy + dy * t };
    };
    const corners = [[R, B], [L, B], [L, T], [R, T]].map(([x, y]) => ({ x, y, a: norm(Math.atan2(y - cy, x - cx)) }));
    const n = 12;
    g.fillStyle(color, alpha);
    for (let i = 0; i < n; i++) {
      const a0 = norm((i / n) * TAU + 0.12);
      const span = (TAU / n) * 0.5;
      const pts = [{ x: cx, y: cy }, hit(a0)];
      // esquinas dentro de la cuña, en orden de ángulo
      corners
        .filter((k) => norm(k.a - a0) < span)
        .sort((p, q) => norm(p.a - a0) - norm(q.a - a0))
        .forEach((k) => pts.push({ x: k.x, y: k.y }));
      pts.push(hit(a0 + span));
      g.fillPoints(pts, true);
    }
  }

  /** Bonus final (ruleta) a todo el ancho; (x, y) = centro. */
  private bonusCard(x: number, y: number, w: number, h: number, s: PlayerState, level: number) {
    const card = this.add.container(x, y);
    const spinIndex = bpBonusSpinIndex(s);
    const pending = spinIndex >= 0 && !s.wheel.bonusSpins[spinIndex]?.claimed;
    const unlocked = level >= BP_TIERS;
    const ready = unlocked && (!s.bp.bonusClaimed || pending);
    // (18-11-2026, usuario) más alta y MUCHO más llamativa: degradado morado-dorado, rayos que giran detrás de una ruleta grande que gira,
    // destellos y, si se puede girar, un botón ¡GIRAR! que late
    const ADD = Phaser.BlendModes.ADD;
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.45).fillRoundedRect(-w / 2 + 4, -h / 2 + 7, w, h, 22);
    bg.fillGradientStyle(0x5a2ea8, 0x5a2ea8, 0x1c0f3d, 0x1c0f3d, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    if (ready) bg.fillGradientStyle(0xffb13b, 0xffb13b, 0xffb13b, 0xffb13b, 0.18, 0.18, 0, 0).fillRoundedRect(-w / 2, -h / 2, w, h * 0.6, { tl: 22, tr: 22, bl: 0, br: 0 });
    bg.fillStyle(0xffffff, 0.08).fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h * 0.36, { tl: 18, tr: 18, bl: 6, br: 6 });
    bg.lineStyle(ready ? 7 : 4, ready ? GOLD : 0x80682e, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    if (ready) bg.lineStyle(2, 0xfff3a0, 0.9).strokeRoundedRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 16);
    card.add(bg);

    const radius = Math.min(86, h * 0.36);
    const wx = -w / 2 + radius + 34;
    if (ready) {
      // (21-11-2026, usuario) BRILLO NUEVO que NO se sale de la card (antes eran rayos largos que giraban y asomaban por los bordes): un halo suave y
      // redondo detrás de la ruleta (su radio nunca pasa del alto de la card), un destello diagonal que barre la card recortado a su interior y un
      // borde dorado que late por dentro
      const glowR = Math.min(h / 2 - 8, radius * 1.5);
      const halo = this.add.graphics({ x: wx, y: 0 }).setBlendMode(ADD);
      for (let i = 14; i >= 1; i--) halo.fillStyle(i > 9 ? 0xffd86a : 0xffb13b, 0.04).fillCircle(0, 0, (glowR * i) / 14);
      card.add(halo);
      this.loop({ targets: halo, scale: { from: 0.86, to: 1 }, alpha: { from: 0.55, to: 1 }, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const edge = this.add.graphics();
      edge.lineStyle(5, 0xfff3a0, 1).strokeRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 19);
      card.add(edge);
      this.loop({ targets: edge, alpha: { from: 0.2, to: 0.85 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const shine = this.add.graphics();
      card.add(shine);
      const sweep = { v: 0 };
      this.loop({
        targets: sweep,
        v: 1,
        duration: 2000,
        repeat: -1,
        repeatDelay: 1100,
        ease: 'Sine.easeInOut',
        onUpdate: () => drawCardShine(shine, w, h, sweep.v),
      });
    }
    // (26-11-2026, usuario) la RULETA del menú (disco + marco con su indicador), en vez de la dibujada
    const wheel = this.add.graphics({ x: wx, y: 0 });
    drawWheelFace(wheel, radius * 0.82, false);
    card.add(wheel);
    if (ready) this.loop({ targets: wheel, angle: 360, duration: 6000, repeat: -1 });
    if (this.textures.exists(WHEEL_FRAME.key)) {
      const d = (WHEEL_FRAME.size * radius * 0.82) / WHEEL_FRAME.disc;
      card.add(this.add.image(wx, 0, WHEEL_FRAME.key).setDisplaySize(d, d));
    }

    const tx = wx + radius + 30;
    // (26-11-2026, usuario) disponible: solo ¡RULETA DISPONIBLE!, más al centro (sin "Toca para girar" ni botón GIRAR); la card late
    const maxTW = w / 2 - 20 - tx;
    const title = this.add.text(pending ? tx + maxTW / 2 : tx, pending ? 0 : -h * 0.17, pending ? '¡RULETA DISPONIBLE!' : 'BONUS FINAL', {
      fontFamily: FONT, fontSize: '34px', color: ready ? '#ffd23f' : '#ffffff', stroke: '#1a0a33', strokeThickness: 6,
    }).setOrigin(pending ? 0.5 : 0, 0.5);
    card.add(title);
    if (title.width > maxTW) title.setScale(maxTW / title.width);
    if (!pending) {
      const sub = s.bp.bonusClaimed ? 'BONUS RECLAMADO' : '1 GIRO DE RULETA · COMPARTIDO';
      const subT = this.add.text(tx + 2, h * 0.06, sub, { fontFamily: FONT, fontSize: '17px', color: '#e2d6ff' }).setOrigin(0, 0.5).setLetterSpacing(1);
      card.add(subT);
      if (subT.width > maxTW) subT.setScale(maxTW / subT.width);
    }
    if (pending) this.loop({ targets: card, scale: { from: 1, to: 1.03 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (ready && !pending) {
      // botón ¡GIRAR! que late
      const bw = 170;
      const btn = this.add.container(tx + bw / 2, h * 0.3);
      const bgb = this.add.graphics();
      bgb.fillStyle(0x0a1638, 1).fillRoundedRect(-bw / 2 - 3, -20, bw + 6, 42, 21);
      bgb.fillGradientStyle(0xffe55a, 0xffe55a, 0xf29a0c, 0xf29a0c, 1).fillRoundedRect(-bw / 2, -18, bw, 36, 18);
      bgb.fillStyle(0xffffff, 0.35).fillRoundedRect(-bw / 2 + 8, -15, bw - 16, 11, 5);
      btn.add([bgb, this.add.text(0, 0, '¡GIRAR!', { fontFamily: FONT, fontSize: '22px', color: '#3a1600' }).setOrigin(0.5)]);
      card.add(btn);
      this.loop({ targets: btn, scale: { from: 1, to: 1.08 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      for (let i = 0; i < 4; i++) {
        const st = this.add.star(-w / 2 + 30 + ((i * 197) % (w - 60)), -h / 2 + 22 + ((i * 71) % (h - 44)), 4, 3, 10, 0xffffff).setBlendMode(ADD).setScale(0);
        card.add(st);
        this.loop({ targets: st, scale: { from: 0, to: 1.2 }, alpha: { from: 1, to: 0 }, angle: 90, delay: i * 300, duration: 700, repeat: -1, repeatDelay: 500 });
      }
    }

    if (s.bp.bonusClaimed && !pending) {
      const ok = this.add.graphics({ x: w / 2 - 30, y: 0 });
      ok.fillStyle(0x07152f, 1).fillCircle(0, 0, 20).fillStyle(0x35c85a, 1).fillCircle(0, 0, 16);
      ok.lineStyle(4, 0xffffff, 1).beginPath().moveTo(-7, 0).lineTo(-2, 6).lineTo(8, -6).strokePath();
      card.add(ok);
    } else {
      card.setSize(w, h).setInteractive({ useHandCursor: true });
      card.on('pointerup', (p: Phaser.Input.Pointer) => {
        if (this.moved > 12 || p.y < this.listTop) return;
        this.openBonusWheel();
      });
    }
    if (!unlocked && !s.bp.bonusClaimed) card.add(this.add.rectangle(0, 0, w, h, 0x02060f, 0.5));
    return card;
  }

  private openBonusWheel() {
    const s = getPlayer() as PlayerState;
    let index = bpBonusSpinIndex(s);
    if (!s.bp.bonusClaimed) {
      const res = playOp('pase.bonus', []); // (cambio 832) lo revisa el servidor
      if (!res.ok) return this.toast('Completa el pase para desbloquear el bonus');
      index = (res.out as { bonusIndex: number }).bonusIndex;
      this.cameras.main.fadeOut(160, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Wheel', { index, bonus: true }));
      return;
    }
    if (index >= 0 && !s.wheel.bonusSpins[index]?.claimed) {
      this.cameras.main.fadeOut(160, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Wheel', { index, bonus: true }));
    }
  }

  private rewardStylePortrait(reward: BpReward, x: number, y: number, height: number) {
    if (reward.kind !== 'item' || !reward.item.startsWith('color:')) return;
    const style = parseCharColorItem(reward.item) ?? parseCharColorItem(`${reward.item}:${getPlayer().equipped.skin}`);
    if (!style) return;
    const portrait = addPortrait(this, style.skin as SkinId, x, y + height / 2, height);
    if (portrait) applyCharColor(portrait, style.id, style.skin);
    return portrait;
  }

  private drawReward(g: Phaser.GameObjects.Graphics, r: BpReward) {
    if (r.kind === 'cash') drawCashIcon(g, 1.3);
    else if (r.kind === 'coins' || r.kind === 'coins2v2') {
      // (21-11-2026) moneda (dorada 1v1 / morada 2v2); la imagen real la pone rewardCell
      g.fillStyle(0x0a1638, 1).fillCircle(0, 0, 27);
      g.fillStyle(r.kind === 'coins' ? 0xffc42e : 0x8a4dff, 1).fillCircle(0, 0, 23);
      g.fillStyle(0xffffff, 0.35).fillCircle(-7, -8, 9);
    } else if (r.kind === 'rays') {
      // Rayo de la ZONA: rayo amarillo sobre un disco
      g.fillStyle(0x07152f, 1).fillCircle(0, 0, 28);
      g.lineStyle(3, 0xffd23f, 1).strokeCircle(0, 0, 26);
      const bolt = [{ x: 4, y: -20 }, { x: -11, y: 3 }, { x: -1, y: 3 }, { x: -5, y: 20 }, { x: 11, y: -4 }, { x: 1, y: -4 }];
      g.fillStyle(0x0a1638, 1).fillPoints(bolt.map((p) => ({ x: p.x + 2, y: p.y + 2 })), true);
      g.fillStyle(0xffe14a, 1).fillPoints(bolt, true);
    } else if (r.kind === 'chest') {
      // (19-11-2026) COFRE NORMAL: el cofre sobre un disco azul (el color del cofre normal)
      g.fillStyle(0x07152f, 1).fillCircle(0, 0, 29);
      g.lineStyle(3, CHEST.colors[0], 1).strokeCircle(0, 0, 27);
      drawChestIcon(g, 19);
    } else if (r.kind === 'mystery') {
      // (respaldo; la fila usa ui/mysteryIcon.ts) orbe morado con aro dorado
      g.fillStyle(0x0a0b2a, 1).fillCircle(0, 0, 29);
      g.fillStyle(GOLD, 1).fillCircle(0, 0, 27);
      g.fillStyle(0x6a2fd6, 1).fillCircle(0, 0, 23);
      g.fillStyle(0xffffff, 0.35).fillCircle(-7, -9, 7);
    } else if (r.kind === 'character') {
      const accent = r.style ? GOLD : NEON;
      g.fillStyle(0x07152f, 1).fillCircle(0, 0, 29);
      g.lineStyle(3, accent, 1).strokeCircle(0, 0, 27);
      g.fillStyle(accent, 0.25).fillCircle(0, 0, 23);
    } else if (r.item.startsWith('emote:')) {
      // emote: disco claro detrás de la carita (la imagen la pone rewardCell); el LEGENDARIO trae su propio fondo (legendEmoteArt)
      if (!EMOTE_ANIM[r.item.split(':')[1] as EmoteKind]) {
        g.fillStyle(0x07152f, 1).fillCircle(0, 0, 29);
        g.fillStyle(0xffffff, 0.9).fillCircle(0, 0, 26);
      }
    } else if (r.item.startsWith('charge:')) {
      // cargando golpe: aro del suelo con el color del efecto
      const col = chargeFxDef(r.item.split(':')[1] as ChargeFxId).color;
      g.fillStyle(0x0a1638, 1).fillRoundedRect(-24, -24, 48, 48, 12);
      g.lineStyle(7, col, 0.35).strokeEllipse(0, 6, 40, 16);
      g.lineStyle(3, col, 1).strokeEllipse(0, 6, 36, 13);
      g.fillStyle(0xffffff, 0.9).fillCircle(0, -8, 5);
    } else if (r.item.startsWith('style:')) {
      // efecto pelota: la pelota con su estela del color del estilo
      const trail = styleLook(r.item.split(':')[1]).trail;
      g.fillStyle(0x0a1638, 1).fillRoundedRect(-24, -24, 48, 48, 12);
      for (let i = 0; i < 4; i++) g.fillStyle(trail, 0.25 + i * 0.18).fillCircle(-15 + i * 6, 9 - i * 4, 3 + i);
      g.fillStyle(0x0a1638, 1).fillCircle(9, -7, 10);
      g.fillStyle(0xd7f53a, 1).fillCircle(9, -7, 8);
      g.fillStyle(0xffffff, 0.7).fillCircle(6, -10, 2.5);
    } else {
      const col = STYLE_SWATCH[r.item] ?? 0x8a93a6;
      g.fillStyle(0x0a1638, 1).fillRoundedRect(-24, -24, 48, 48, 12);
      g.fillStyle(col, 1).fillRoundedRect(-20, -20, 40, 40, 10);
      g.fillStyle(0xffffff, 0.3).fillRoundedRect(-15, -16, 30, 8, 4);
    }
  }

  // ================================================================ acciones
  /** (cambio 832) cobrar va por el servidor (el SORPRESA lo sortea él): se espera su respuesta; sin conexión no se cobra */
  private claimBusy = false;
  private async claimOp(op: 'pase.cobrar' | 'pase.bienvenida', args: unknown[]): Promise<{ given: BpReward; dupCash?: number } | { error: string } | null> {
    if (this.claimBusy) return null;
    this.claimBusy = true;
    try {
      const r = await awaitOp(op, args);
      if (!this.scene.isActive()) return null;
      return r.ok ? (r.out as { given: BpReward; dupCash?: number }) : { error: r.error };
    } finally {
      this.claimBusy = false;
    }
  }

  private async claim(track: BpTrack, tier: number, x: number, y: number) {
    const res = await this.claimOp('pase.cobrar', [track, tier]);
    if (!res) return;
    if ('error' in res) return this.toast(res.error === 'sin_conexion' ? 'Sin conexión. Toca otra vez' : res.error === 'not_premium' ? 'Necesitas el Pase Premium' : 'Aún no disponible');
    this.burst(x, y, track === 'prem' ? GOLD : 0x8fd0ff);
    this.rewardFx(res.given, x, y, res.dupCash);
  }

  /**
   * (18-11-2026, usuario) Animación del premio: DINERO / RAYOS vuelan en tandas a la billetera (arriba a la derecha) y su contador
   * sube con cada tanda; el PERSONAJE final tiene su celebración a pantalla completa; el resto, el aviso de siempre.
   */
  private rewardFx(r: BpReward, x: number, y: number, dupCash?: number) {
    // (21-11-2026, usuario) DINERO y MONEDAS (1v1 y 2v2): se reclaman en silencio, sin celebración ni vuelo a la billetera (quien junta rápido no espera)
    if (r.kind === 'cash' || r.kind === 'coins' || r.kind === 'coins2v2') return this.quietGain(r, x, y);
    if (r.kind === 'character') return this.characterUnlock(r);
    if (r.kind === 'mystery') return this.toast('Ya tienes todos los cosméticos disponibles para este premio');
    // lo demás (efecto pelota, cargando golpe, color, emote, rayos, cofre) tiene su celebración a pantalla completa (rewardUnlock)
    this.rewardUnlock(r, x, y, dupCash);
  }

  /**
   * (02-12-2026, usuario) Dinero / monedas cobrados: la MISMA imagen del premio (del mismo tamaño que en la celda) y debajo "+N" salen de donde
   * se tocó, laten un instante y vuelan achicándose hasta el botón VOLVER (como si se fueran al menú), que rebota al recibirlos. Sin pantalla
   * de celebración (quien junta rápido no espera). Antes: solo un texto "+N DINERO" que subía.
   */
  private quietGain(r: Extract<BpReward, { kind: 'cash' | 'coins' | 'coins2v2' }>, x: number, y: number) {
    const iy = y - 22; // el icono de la celda va 22 px sobre su centro
    const c = this.add.container(x, iy).setDepth(9500);
    const cashKey = r.kind !== 'cash' ? null : r.amount === 1 ? 'bp-cash-1' : r.amount < 10 ? 'bp-cash-pack' : null;
    const coinKey = r.kind === 'coins' ? 'coin-1' : r.kind === 'coins2v2' ? 'coin-2v2' : null;
    if (coinKey && this.textures.exists(coinKey)) c.add(this.add.image(0, 0, coinKey).setDisplaySize(84, 84));
    else if (cashKey && this.textures.exists(cashKey)) c.add(this.add.image(0, 0, cashKey).setDisplaySize(cashKey === 'bp-cash-1' ? 92 : 100, cashKey === 'bp-cash-1' ? 92 : 100));
    else if (r.kind === 'cash') {
      const g = this.add.graphics();
      drawCashIcon(g, 1.3);
      c.add(g);
    }
    const color = r.kind === 'cash' ? '#8dffad' : r.kind === 'coins2v2' ? '#d2b0ff' : '#ffd23f';
    const t = this.add.text(0, 62, `+${r.amount.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '34px', color, stroke: '#06122e', strokeThickness: 7 }).setOrigin(0.5);
    c.add(t);
    // sale con un latido
    c.setScale(0.6);
    this.tweens.add({ targets: c, scale: 1.12, duration: 160, ease: 'Back.easeOut', yoyo: true, hold: 60 });
    // y vuela al botón VOLVER achicándose (con un pequeño arco hacia arriba)
    const bx = this.backBtn?.x ?? 54;
    const by = this.backBtn?.y ?? 64;
    const from = { x, y: iy };
    const fly = { u: 0 };
    this.tweens.add({
      targets: fly,
      u: 1,
      delay: 420,
      duration: 620,
      ease: 'Cubic.easeIn',
      onUpdate: () => {
        const u = fly.u;
        const arc = Math.sin(u * Math.PI) * 60;
        c.setPosition(from.x + (bx - from.x) * u, from.y + (by - from.y) * u - arc);
        c.setScale(1 - 0.8 * u);
        c.setAlpha(u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15);
      },
      onComplete: () => {
        c.destroy();
        const b = this.backBtn;
        if (b?.active) {
          this.tweens.killTweensOf(b);
          b.setScale(1);
          this.tweens.add({ targets: b, scale: 1.18, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
          const ring = this.add.circle(b.x, b.y, 26, 0xffffff, 0).setStrokeStyle(4, r.kind === 'cash' ? 0x8dffad : 0xffd23f, 0.9).setDepth(9501);
          this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
        }
      },
    });
  }
  /**
   * (18-11-2026, usuario) Celda de una reacción legendaria animada, con rayos de luz que giran y cinta "LEGENDARIA".
   * ANIMADO en bucle con la cara de MAI (es el Pase de Mai). (cx, iy) = centro del icono; w × h = la celda.
   */
  private legendEmoteArt(c: Phaser.GameObjects.Container, cx: number, iy: number, w: number, h: number, kind: EmoteKind, skin?: string) {
    const ADD = Phaser.BlendModes.ADD;
    // (21-11-2026, usuario) sin el marco dorado ni el fondo degradado naranja de la celda: quedan los rayos, el halo, el emote y la cinta
    const bh = h - 20;
    const top = h / 2 - bh / 2;
    // rayos de luz que giran detrás del emote
    const rays = this.add.graphics({ x: cx, y: iy }).setBlendMode(ADD);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillStyle(0xfff1a0, i % 2 ? 0.18 : 0.32).fillTriangle(0, 0, Math.cos(a - 0.12) * 78, Math.sin(a - 0.12) * 78, Math.cos(a + 0.12) * 78, Math.sin(a + 0.12) * 78);
    }
    c.add(rays);
    this.loop({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
    const halo = this.add.circle(cx, iy, 46, 0xffd23f, 0.35).setBlendMode(ADD);
    c.add(halo);
    this.loop({ targets: halo, scale: { from: 0.9, to: 1.15 }, alpha: { from: 0.45, to: 0.2 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    ensureEmoteAnims(this);
    const key = emoteTexture(this, kind, skin);
    if (this.textures.exists(key)) {
      const spr = this.add.sprite(cx, iy, key, EMOTE_ANIM[kind]?.still ?? 0).setDisplaySize(96, 96);
      c.add(spr);
      if (this.anims.exists(`${key}-loop`)) spr.play(`${key}-loop`);
    }
    // cinta LEGENDARIA arriba
    const rw = 132;
    const ry = top + 4;
    const rib = this.add.graphics();
    rib.fillStyle(0x3a1600, 1).fillRoundedRect(cx - rw / 2 - 2, ry - 2, rw + 4, 26, 13);
    rib.fillGradientStyle(0xffe14d, 0xffe14d, 0xff8a1e, 0xff8a1e, 1).fillRoundedRect(cx - rw / 2, ry, rw, 22, 11);
    c.add(rib);
    c.add(this.add.text(cx, ry + 11, 'LEGENDARIA', { fontFamily: FONT, fontSize: '15px', color: '#3a1600' }).setOrigin(0.5).setLetterSpacing(2));
    // destellos
    for (let i = 0; i < 3; i++) {
      const st = this.add.star(cx + (i - 1) * 46, iy - 30 + (i % 2) * 50, 4, 3, 9, 0xffffff).setBlendMode(ADD).setScale(0);
      c.add(st);
      this.loop({ targets: st, scale: { from: 0, to: 1.1 }, alpha: { from: 1, to: 0 }, angle: 90, delay: i * 350, duration: 700, repeat: -1, repeatDelay: 400 });
    }
  }

  private walletIcon(r: Extract<BpReward, { kind: 'cash' | 'rays' }>, x: number, y: number, size: number): Phaser.GameObjects.Image | Phaser.GameObjects.Graphics {
    if (r.kind === 'cash' && this.textures.exists('bp-cash-1')) return this.add.image(x, y, 'bp-cash-1').setDisplaySize(size, size);
    const g = this.add.graphics({ x, y }).setScale(size / 48);
    this.drawReward(g, r);
    return g;
  }

  private flyToWallet(r: Extract<BpReward, { kind: 'cash' | 'rays' }>, x: number, y: number) {
    const W = this.scale.width;
    const p = getPlayer() as PlayerState;
    const total = r.kind === 'cash' ? p.gems : p.zone.rays;
    let shown = Math.max(0, total - r.amount);
    // billetera: pastilla que baja desde arriba a la derecha con el saldo anterior
    const wx = W - 96;
    const wy = 40;
    const pill = this.add.container(wx, wy - 120).setDepth(9500);
    const bg = this.add.graphics();
    bg.fillStyle(0x061431, 0.95).fillRoundedRect(-84, -28, 168, 56, 28).lineStyle(3, GOLD, 1).strokeRoundedRect(-84, -28, 168, 56, 28);
    const icon = this.walletIcon(r, -50, 0, 50);
    const num = this.add.text(18, 0, String(shown), { fontFamily: FONT, fontSize: '30px', color: '#ffffff', stroke: '#061431', strokeThickness: 5 }).setOrigin(0.5);
    pill.add([bg, icon, num]);
    this.tweens.add({ targets: pill, y: wy, duration: 260, ease: 'Back.easeOut' });
    // tandas: hasta 12 piezas; cada una suma su parte al llegar
    const n = Math.max(1, Math.min(12, r.amount));
    const step = r.amount / n;
    let arrived = 0;
    for (let i = 0; i < n; i++) {
      const piece = this.walletIcon(r, x, y, 44).setDepth(9400).setAlpha(0);
      const a = Math.random() * Math.PI * 2;
      const sx = x + Math.cos(a) * Phaser.Math.Between(30, 80);
      const sy = y + Math.sin(a) * Phaser.Math.Between(20, 60);
      this.tweens.add({
        targets: piece,
        x: sx,
        y: sy,
        alpha: 1,
        angle: Phaser.Math.Between(-30, 30),
        delay: i * 35,
        duration: 220,
        ease: 'Cubic.easeOut',
        onComplete: () =>
          this.tweens.add({
            targets: piece,
            x: wx - 50,
            y: wy,
            scale: piece.scale * 0.6,
            angle: 0,
            delay: 120 + i * 70,
            duration: 420,
            ease: 'Cubic.easeIn',
            onComplete: () => {
              piece.destroy();
              arrived++;
              shown = arrived === n ? total : Math.round(total - r.amount + step * arrived);
              num.setText(String(shown));
              uiSound(this, 'duel-tick');
              this.tweens.add({ targets: pill, scale: { from: 1.15, to: 1 }, duration: 160, ease: 'Quad.easeOut' });
              // destellito en la billetera
              const sp = this.add.star(wx - 50, wy, 5, 5, 14, 0xffffff).setDepth(9501).setBlendMode(Phaser.BlendModes.ADD);
              this.tweens.add({ targets: sp, scale: 2, alpha: 0, angle: 90, duration: 280, onComplete: () => sp.destroy() });
              if (arrived === n) {
                const plus = this.add.text(wx, wy + 44, `+${r.amount}`, { fontFamily: FONT, fontSize: '26px', color: '#9fe8a0', stroke: '#0a3a18', strokeThickness: 5 }).setOrigin(0.5).setDepth(9501);
                this.tweens.add({ targets: plus, y: plus.y + 14, alpha: { from: 1, to: 0 }, delay: 500, duration: 500, onComplete: () => plus.destroy() });
                this.tweens.add({ targets: pill, y: wy - 120, delay: 1100, duration: 280, ease: 'Back.easeIn', onComplete: () => pill.destroy(true) });
              }
            },
          }),
      });
    }
  }

  /** (18-11-2026, usuario) PERSONAJE final del pase: celebración a pantalla completa (que se sienta un premio valioso). Tocar cierra. */
  private characterUnlock(r: Extract<BpReward, { kind: 'character' }>) {
    const W = this.scale.width;
    const H = this.scale.height;
    const cx = W / 2;
    const cy = H * 0.45;
    const all: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      all.push(o);
      (o as unknown as Phaser.GameObjects.Components.Depth).setDepth?.(9600 + all.length * 0.01);
      return o;
    };
    uiSound(this, 'duel-win');
    this.cameras.main.flash(350, 255, 240, 190);
    this.cameras.main.shake(260, 0.008);
    // (21-11-2026, usuario) PANTALLA COMPLETA, como el premio de la ruleta: fondo azul del juego OPACO (el Pase no se ve detrás)
    const dim = add(this.add.image(0, 0, this.unlockBgKey(W, H)).setOrigin(0).setAlpha(0).setInteractive());
    this.tweens.add({ targets: dim, alpha: 1, duration: 180 });
    // rayos de luz dorados que giran detrás
    const rays = add(this.add.graphics({ x: cx, y: cy }).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    const R = Math.max(W, H);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      rays.fillStyle(i % 2 ? GOLD : 0xfff1b8, 0.22).fillTriangle(0, 0, Math.cos(a - 0.09) * R, Math.sin(a - 0.09) * R, Math.cos(a + 0.09) * R, Math.sin(a + 0.09) * R);
    }
    this.tweens.add({ targets: rays, alpha: 1, duration: 400 });
    this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
    // (sin el círculo dorado detrás del personaje: usuario 21-11-2026)
    // el personaje entra creciendo con rebote y luego flota (más grande: 0,46 → 0,56 del alto)
    const key = passPortrait(r.skin)?.key ?? 'portrait-mai';
    if (this.textures.exists(key)) {
      const ph = Math.min(H * 0.56, 520);
      const img = add(this.add.image(cx, cy, key));
      if (r.color && (COLOR_SKINS as readonly string[]).includes(r.skin)) applyCharColor(img, r.color, r.skin);
      const k = ph / img.height;
      img.setScale(0);
      this.tweens.add({
        targets: img,
        scale: k,
        delay: 250,
        duration: 650,
        ease: 'Back.easeOut',
        onComplete: () => this.tweens.add({ targets: img, y: cy - 10, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      });
    }
    // textos
    const title = r.soon ? '¡PERSONAJE RESERVADO!' : '¡PERSONAJE DESBLOQUEADO!';
    const t1 = add(this.add.text(cx, H * 0.15, title, { fontFamily: FONT, fontSize: '44px', color: '#ffe36b', stroke: '#5a3200', strokeThickness: 9, align: 'center' }).setOrigin(0.5).setAlpha(0));
    fitText(t1, W - 40);
    const s1 = t1.scale;
    t1.setScale(s1 * 3);
    this.tweens.add({ targets: t1, scale: s1, alpha: 1, delay: 150, duration: 380, ease: 'Back.easeOut' });
    const name = add(this.add.text(cx, H * 0.77, r.name.toUpperCase(), { fontFamily: FONT, fontSize: '64px', color: '#ffffff', stroke: '#5a3200', strokeThickness: 11 }).setOrigin(0.5).setAlpha(0));
    fitText(name, W - 40);
    this.tweens.add({ targets: name, alpha: 1, y: { from: H * 0.77 + 40, to: H * 0.77 }, delay: 700, duration: 400, ease: 'Back.easeOut' });
    const sub = add(this.add.text(cx, H * 0.77 + 54, rewardLabel(r).sub, { fontFamily: FONT, fontSize: '24px', color: '#ffd86a', stroke: '#061431', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2).setAlpha(0));
    this.tweens.add({ targets: sub, alpha: 1, delay: 950, duration: 300 });
    if (r.soon) {
      // aún no se puede jugar: se avisa para que no se espere poder elegirlo ya
      const soon = add(this.add.text(cx, H * 0.77 + 94, 'PODRÁS JUGAR CUANDO SE PUBLIQUE', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#061431', strokeThickness: 5 }).setOrigin(0.5).setLetterSpacing(1).setAlpha(0));
      fitText(soon, W - 40);
      this.tweens.add({ targets: soon, alpha: 1, delay: 1150, duration: 300 });
    }
    const tap = add(this.add.text(cx, H * 0.92, 'Toca para continuar', { fontFamily: FONT, fontSize: '20px', color: '#d1e3ff' }).setOrigin(0.5).setAlpha(0));
    this.tweens.add({ targets: tap, alpha: { from: 0, to: 1 }, delay: 1600, duration: 600, yoyo: true, repeat: -1 });
    // confeti y estrellas
    const cols = [GOLD, 0xffffff, 0xff5f7e, 0x5fe8ff, 0x9fe8a0];
    for (let i = 0; i < 70; i++) {
      const c = add(this.add.rectangle(Phaser.Math.Between(0, W), -20 - Math.random() * H * 0.5, Phaser.Math.Between(6, 12), Phaser.Math.Between(10, 18), Phaser.Utils.Array.GetRandom(cols)));
      this.tweens.add({ targets: c, y: H + 40, x: (c as Phaser.GameObjects.Rectangle).x + Phaser.Math.Between(-80, 80), angle: Phaser.Math.Between(-540, 540), delay: 200 + Math.random() * 900, duration: Phaser.Math.Between(1800, 3000), ease: 'Sine.easeIn' });
    }
    this.time.delayedCall(250, () => this.burst(cx, cy, GOLD));
    this.time.delayedCall(550, () => this.burst(cx, cy, 0xffffff));
    // cerrar (tras un instante, para no saltarla sin querer)
    this.time.delayedCall(900, () =>
      (dim as Phaser.GameObjects.Image).once('pointerup', () => {
        this.tweens.killTweensOf(all);
        this.tweens.add({ targets: all, alpha: 0, duration: 220, onComplete: () => all.forEach((o) => o.destroy()) });
      }),
    );
  }

  /**
   * (21-11-2026, usuario) Celebración de DINERO / RAYOS / EMOTE: el mismo estilo que la del personaje nuevo (pantalla completa, fondo azul opaco, rayos de
   * luz, icono con rebote, confeti) pero con MENOS IMPACTO: sin sacudida ni destello de cámara, icono y textos más chicos, rayos más suaves y menos
   * confeti. Tocar cierra; entonces el dinero / los rayos vuelan a la billetera (flyToWallet, desde (x, y)).
   */
  private rewardUnlock(r: Extract<BpReward, { kind: 'rays' | 'item' | 'chest' }>, x: number, y: number, dupCash?: number) {
    const W = this.scale.width;
    const H = this.scale.height;
    const cx = W / 2;
    const cy = H * 0.4;
    const all: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      all.push(o);
      (o as unknown as Phaser.GameObjects.Components.Depth).setDepth?.(9600 + all.length * 0.01);
      return o;
    };
    // (21-11-2026, usuario) el cofre dice qué le pasó: nuevo, evolucionó o (ya era épico) monedas
    const label = r.kind === 'chest'
      ? { top: r.coins ? `+${r.coins}` : CHEST.names[r.level ?? 0], sub: r.coins ? 'MONEDAS · TU COFRE YA ES ÉPICO' : r.upgraded ? '¡EVOLUCIONÓ!' : 'SE ABRE EN 2 DÍAS' }
      : rewardLabel(r);
    const [, emoteKind, emoteSkin] = r.kind === 'item' && r.item.startsWith('emote:')
      ? r.item.split(':') as [string, EmoteKind, string?] : [];
    const legend = !!(emoteKind && EMOTE_ANIM[emoteKind]);
    const it = r.kind === 'item' ? r.item : '';
    const title = r.kind === 'rays' ? '¡RAYOS!' : r.kind === 'chest' ? (r.coins ? '¡COFRE ÉPICO!' : r.upgraded ? '¡COFRE EVOLUCIONADO!' : '¡COFRE NUEVO!') : emoteKind ? (legend ? '¡REACCIÓN LEGENDARIA!' : '¡REACCIÓN NUEVA!') : it.startsWith('charge:') ? '¡CARGANDO GOLPE NUEVO!' : it.startsWith('style:') ? '¡EFECTO DE PELOTA NUEVO!' : it.startsWith('color:') ? '¡ESTILO NUEVO!' : '¡NUEVO!';
    const main = r.kind === 'rays' ? `+${r.amount}` : label.top;
    uiSound(this, 'duel-win');
    const dim = add(this.add.image(0, 0, this.unlockBgKey(W, H)).setOrigin(0).setAlpha(0).setInteractive());
    this.tweens.add({ targets: dim, alpha: 1, duration: 180 });
    // rayos de luz (más suaves que los del personaje)
    const rays = add(this.add.graphics({ x: cx, y: cy }).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    const R = Math.max(W, H);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillStyle(i % 2 ? GOLD : 0xfff1b8, 0.12).fillTriangle(0, 0, Math.cos(a - 0.08) * R, Math.sin(a - 0.08) * R, Math.cos(a + 0.08) * R, Math.sin(a + 0.08) * R);
    }
    this.tweens.add({ targets: rays, alpha: 1, duration: 400 });
    this.tweens.add({ targets: rays, angle: 360, duration: 18000, repeat: -1 });
    // el icono del premio (entra con rebote y flota)
    const SZ = 210;
    let icon: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
    const stylePortrait = this.rewardStylePortrait(r, cx, cy, Math.min(H * 0.38, W * 0.62, 420));
    if (stylePortrait) {
      icon = stylePortrait;
    } else if (emoteKind) {
      ensureEmoteAnims(this);
      const key = emoteTexture(this, emoteKind, emoteSkin);
      if (key && this.textures.exists(key)) {
        const spr = this.add.sprite(cx, cy, key, EMOTE_ANIM[emoteKind]?.still ?? 0).setDisplaySize(SZ, SZ);
        if (this.anims.exists(`${key}-loop`)) spr.play(`${key}-loop`);
        icon = spr;
      } else icon = this.add.graphics({ x: cx, y: cy });
    } else if (r.kind === 'chest') {
      // (02-12-2026, usuario) si EVOLUCIONÓ, entra el cofre que tenías y se ve cómo pasa al nuevo (playChestEvolve, tras la entrada)
      icon = chestImage(this, cx, cy, SZ * 1.15, r.upgraded && (r.level ?? 0) > 0 ? (r.level ?? 1) - 1 : (r.level ?? 0));
    } else {
      const g = this.add.graphics({ x: cx, y: cy }).setScale(4.2);
      this.drawReward(g, r);
      icon = g;
    }
    add(icon);
    const k = (icon as unknown as { scaleX: number }).scaleX;
    icon.setScale(0);
    this.tweens.add({
      targets: icon,
      scale: k,
      delay: 200,
      duration: 520,
      ease: 'Back.easeOut',
      onComplete: () => {
        const lv = r.kind === 'chest' ? (r.level ?? 0) : 0;
        if (r.kind === 'chest' && r.upgraded && lv > 0) {
          // tras la entrada: el cofre evoluciona y recién después flota
          playChestEvolve(this, icon, lv - 1, lv, (icon as unknown as { depth: number }).depth, () => this.time.delayedCall(500, () => icon.active && this.tweens.add({ targets: icon, y: cy - 8, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })));
          return;
        }
        this.tweens.add({ targets: icon, y: icon.y - 8, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    });
    // textos
    const t1 = add(this.add.text(cx, H * 0.17, title, { fontFamily: FONT, fontSize: '38px', color: '#ffe36b', stroke: '#5a3200', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setAlpha(0));
    fitText(t1, W - 40);
    const s1 = t1.scale;
    t1.setScale(s1 * 2);
    this.tweens.add({ targets: t1, scale: s1, alpha: 1, delay: 120, duration: 340, ease: 'Back.easeOut' });
    const num = add(this.add.text(cx, H * 0.66, main, { fontFamily: FONT, fontSize: '56px', color: '#ffffff', stroke: '#5a3200', strokeThickness: 10 }).setOrigin(0.5).setAlpha(0));
    fitText(num, W - 40);
    this.tweens.add({ targets: num, alpha: 1, y: { from: H * 0.66 + 30, to: H * 0.66 }, delay: 500, duration: 360, ease: 'Back.easeOut' });
    const sub = add(this.add.text(cx, H * 0.66 + 50, label.sub, { fontFamily: FONT, fontSize: '22px', color: '#ffd86a', stroke: '#061431', strokeThickness: 5 }).setOrigin(0.5).setLetterSpacing(2).setAlpha(0));
    this.tweens.add({ targets: sub, alpha: 1, delay: 750, duration: 300 });
    if (dupCash) {
      // lo tenías: se compensó en dinero (sin animación, solo se avisa)
      const dup = add(this.add.text(cx, H * 0.66 + 88, `Ya lo tenías: +${dupCash} de dinero`, { fontFamily: FONT, fontSize: '18px', color: '#9fe8a0', stroke: '#061431', strokeThickness: 4 }).setOrigin(0.5).setAlpha(0));
      fitText(dup, W - 40);
      this.tweens.add({ targets: dup, alpha: 1, delay: 950, duration: 300 });
    }
    const tap = add(this.add.text(cx, H * 0.9, 'Toca para continuar', { fontFamily: FONT, fontSize: '18px', color: '#d1e3ff' }).setOrigin(0.5).setAlpha(0));
    this.tweens.add({ targets: tap, alpha: { from: 0, to: 1 }, delay: 1100, duration: 600, yoyo: true, repeat: -1 });
    // confeti suave
    const cols = [GOLD, 0xffffff, 0x5fe8ff, 0x9fe8a0];
    for (let i = 0; i < 28; i++) {
      const c = add(this.add.rectangle(Phaser.Math.Between(0, W), -20 - Math.random() * H * 0.4, Phaser.Math.Between(5, 10), Phaser.Math.Between(8, 15), Phaser.Utils.Array.GetRandom(cols)));
      this.tweens.add({ targets: c, y: H + 40, x: (c as Phaser.GameObjects.Rectangle).x + Phaser.Math.Between(-60, 60), angle: Phaser.Math.Between(-420, 420), delay: 150 + Math.random() * 700, duration: Phaser.Math.Between(1800, 2800), ease: 'Sine.easeIn' });
    }
    this.time.delayedCall(220, () => this.burst(cx, cy, GOLD));
    // cerrar (tras un instante, para no saltarla sin querer); el dinero / los rayos vuelan entonces a la billetera
    this.time.delayedCall(700, () =>
      (dim as Phaser.GameObjects.Image).once('pointerup', () => {
        this.tweens.killTweensOf(all);
        this.tweens.add({ targets: all, alpha: 0, duration: 200, onComplete: () => all.forEach((o) => o.destroy()) });
        if (r.kind === 'rays') this.flyToWallet(r, x, y);
      }),
    );
  }

  /**
   * Fondo OPACO a pantalla completa de la celebración del personaje (el mismo azul marino → azul eléctrico con viñeta y franjas suaves que el fondo del
   * premio de la ruleta, scenes/WheelScene.ts `background`). Devuelve la clave de su textura (se vuelve a crear si cambia el tamaño de la pantalla).
   */
  private unlockBgKey(W: number, H: number): string {
    const KEY = 'bp-unlock-bg';
    const old = this.textures.exists(KEY) ? this.textures.get(KEY).getSourceImage() : null;
    if (old && old.width === W && old.height === H) return KEY;
    if (this.textures.exists(KEY)) this.textures.remove(KEY);
    const tex = this.textures.createCanvas(KEY, W, H);
    if (!tex) return KEY;
    const ctx = tex.getContext();
    const rad = ctx.createRadialGradient(W / 2, H * 0.43, 10, W / 2, H * 0.43, Math.max(W, H) * 0.78);
    rad.addColorStop(0, '#2f5fd6');
    rad.addColorStop(0.32, '#16398f');
    rad.addColorStop(0.68, '#0b1733');
    rad.addColorStop(1, '#03070f');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#7fb0ff';
    for (let x = -H; x < W + H; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 38, 0);
      ctx.lineTo(x + 38 - H * 0.6, H);
      ctx.lineTo(x - H * 0.6, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    tex.refresh();
    return KEY;
  }

  private async claimWelcome(track: BpTrack, x: number, y: number) {
    const res = await this.claimOp('pase.bienvenida', [track]);
    if (!res) return;
    if ('error' in res) return this.toast(res.error === 'sin_conexion' ? 'Sin conexión. Toca otra vez' : res.error === 'not_premium' ? 'Necesitas el Pase Premium' : 'Regalo ya reclamado');
    this.burst(x, y, track === 'prem' ? GOLD : 0x8fd0ff);
    this.rewardFx(res.given, x, y, res.dupCash);
  }

  private buyPremium() {
    const res = playOp('pase.premium', []); // (cambio 832) lo cobra el servidor
    if (!res.ok) {
      const cash = getPlayer().gems;
      if (res.error === 'real_money') return this.toast(`Pase Premium ${BP_SEASON.premiumRealPrice} · pago con dinero real: próximamente`);
      return this.toast(res.error === 'not_enough_cash' ? `Te faltan ${BP_SEASON.premiumCash - cash} de dinero: consíguelo en el camino gratis del pase` : 'Ya tienes el Pase Premium');
    }
    this.burst(this.scale.width - 170, 200, GOLD);
    this.toast('¡PASE PREMIUM ACTIVADO!');
  }

  // ================================================================ desplazamiento
  private setupScroll() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y < this.listTop) return;
      if (p.x > this.scale.width - 100 && p.y > this.scale.height - 110) return;
      this.tweens.killTweensOf(this.scrollMotion);
      this.dragging = true;
      this.dragFrom = p.y;
      this.dragOffset = this.listOffset;
      this.moved = 0;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dy = p.y - this.dragFrom;
      this.moved = Math.max(this.moved, Math.abs(dy));
      this.updateListScroll(this.dragOffset - dy);
    });
    this.input.on('pointerup', () => {
      this.dragging = false;
      this.time.delayedCall(0, () => (this.moved = 0));
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.updateListScroll(this.listOffset + dy);
    });
  }

  private scrollMotion = { offset: 0 };

  private updateListScroll(offset: number) {
    this.listOffset = Phaser.Math.Clamp(offset, 0, -this.scrollMin);
    this.ensureRows();
    this.refreshBottomControl();
  }

  private refreshBottomControl() {
    const maxOffset = -this.scrollMin;
    const atBonus = maxOffset > 0 && this.listOffset >= maxOffset - 12;
    if (this.bottomIndicator) {
      const row = Math.min(BP_TIERS, Math.max(1, Math.floor((this.listOffset - FIRST_EXTRA) / ROW_H) + 1));
      this.bottomIndicator.setText(atBonus ? 'BONUS' : `NIVEL ${row}`).setVisible(this.listOffset >= ROW_H / 2);
    }
    if (this.bottomArrowGraphics) {
      const g = this.bottomArrowGraphics;
      g.clear();
      g.fillStyle(0x07152f, 0.96).fillCircle(0, 0, 30);
      g.lineStyle(3, GOLD, 1).strokeCircle(0, 0, 30);
      g.lineStyle(6, 0xffffff, 1).beginPath();
      if (atBonus) g.moveTo(-10, 5).lineTo(0, -6).lineTo(10, 5).strokePath();
      else g.moveTo(-10, -5).lineTo(0, 6).lineTo(10, -5).strokePath();
    }
  }

  private addBottomButton() {
    const x = this.scale.width - 48;
    const y = this.scale.height - 54;
    const button = this.add.container(x, y).setDepth(200);
    const g = this.add.graphics();
    button.add(g);
    this.bottomArrowGraphics = g;
    button.setSize(64, 64).setInteractive({ useHandCursor: true });
    this.bottomIndicator = this.add.text(x, y - 44, '', { fontFamily: FONT, fontSize: '14px', color: '#ffffff', backgroundColor: '#07152f', padding: { x: 9, y: 5 } })
      .setOrigin(0.5)
      .setDepth(201)
      .setVisible(false);
    button.on('pointerdown', () => {
      this.tweens.killTweensOf(this.scrollMotion);
      this.scrollMotion.offset = this.listOffset;
      const atBonus = this.listOffset >= -this.scrollMin - 12;
      this.tweens.add({
        targets: this.scrollMotion,
        offset: atBonus ? 0 : -this.scrollMin,
        duration: 650,
        ease: 'Cubic.easeInOut',
        onUpdate: () => this.updateListScroll(this.scrollMotion.offset),
      });
    });
  }

  // ================================================================ piezas
  /**
   * Botón verde de precio al estilo Clash Royale ("¡Mejorar!"): rectángulo redondeado verde brillante con borde oscuro,
   * canto inferior más oscuro (relieve), brillo arriba y el texto blanco con contorno. Se hunde al pulsarlo.
   */
  private priceButton(x: number, y: number, w: number, h: number, label: string, onClick: () => void) {
    const c = this.add.container(x, y);
    const face = this.add.container(0, 0);
    const r = 14;
    const g = this.add.graphics();
    g.fillStyle(0x0b3d12, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 9, r + 3); // borde oscuro
    g.fillStyle(0x1f8a2c, 1).fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r); // canto inferior (relieve)
    g.fillStyle(0x43c83c, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.fillStyle(0x6fe05a, 1).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.48, { tl: r - 2, tr: r - 2, bl: 6, br: 6 });
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + 10, -h / 2 + 6, w - 20, 7, 4); // brillo
    face.add(g);
    const t = this.add.text(0, 1, label, { fontFamily: FONT, fontSize: `${Math.round(h * 0.42)}px`, color: '#ffffff', stroke: '#0b3d12', strokeThickness: 6 }).setOrigin(0.5);
    t.setShadow(0, 3, '#0b3d12', 0, true, false);
    fitText(t, w - 20);
    face.add(t);
    c.add(face);
    c.setSize(w, h + 6).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => face.setY(3));
    c.on('pointerout', () => face.setY(0));
    c.on('pointerup', () => {
      face.setY(0);
      onClick();
    });
    return c;
  }

  private burst(x: number, y: number, col: number) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const st = this.add.star(x, y, 5, 4, 10, Phaser.Utils.Array.GetRandom([col, 0xffffff])).setDepth(9000).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: st, x: x + Math.cos(a) * 120, y: y + Math.sin(a) * 90, angle: 240, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => st.destroy() });
    }
  }

  /** (02-12-2026) botón VOLVER: destino del dinero / monedas cobrados (van "al menú") */
  private backBtn?: Phaser.GameObjects.Container;

  private backButton(x: number, y: number, onClick: () => void) {
    const c = this.add.container(x, y);
    const s = 64;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-s / 2 + 3, -s / 2 + 5, s, s, 18);
    g.fillStyle(NAVY, 0.94).fillRoundedRect(-s / 2, -s / 2, s, s, 18);
    g.lineStyle(3, NEON, 1).strokeRoundedRect(-s / 2, -s / 2, s, s, 18);
    g.lineStyle(6, 0xffffff, 1).beginPath().moveTo(6, -13).lineTo(-8, 0).lineTo(6, 13).strokePath();
    c.add(g);
    c.setSize(s, s).setInteractive({ useHandCursor: true }).setDepth(150);
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      onClick();
    });
    return c;
  }

  private toast(msg: string) {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add.text(W / 2, H * 0.5, msg, { ...textStyle(24), align: 'center', wordWrap: { width: W - 80 } }).setOrigin(0.5).setDepth(9000).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 200 });
    this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 300, onComplete: () => t.destroy() });
  }
}

/** Billetes (dinero), mismo dibujo que el contador del menú, a escala `k`. */
export function drawCashIcon(g: Phaser.GameObjects.Graphics, k = 1, x = 0, y = 0) {
  const b = (dx: number, dy: number, col: number) => {
    g.fillStyle(0x1a1033, 1).fillRoundedRect(x + dx - 16 * k, y + dy - 10 * k, 32 * k, 20 * k, 4 * k);
    g.fillStyle(col, 1).fillRoundedRect(x + dx - 14 * k, y + dy - 8 * k, 28 * k, 16 * k, 3 * k);
    g.fillStyle(0xcdeccf, 1).fillCircle(x + dx, y + dy, 4.5 * k);
    g.lineStyle(1.5 * k, 0x2b7a40, 1).strokeRoundedRect(x + dx - 11 * k, y + dy - 5 * k, 22 * k, 10 * k, 2 * k);
  };
  b(-3 * k, -5 * k, 0x2f8f48); // billete de atrás
  b(3 * k, 4 * k, 0x3fae5a);
}

/** Textos del premio. */
/** etiqueta de la celda del personaje del final: su variante (color / estilo) o, si aún no se puede jugar, que llega pronto */
function characterTag(r: Extract<BpReward, { kind: 'character' }>): string {
  if (r.color) return r.soon ? '★ DORADO · PRONTO' : '★ ESTILO DORADO';
  if (r.style) return '★ ESTILO ORO';
  return r.soon ? 'PRÓXIMAMENTE' : 'PERSONAJE NUEVO';
}

function rewardLabel(r: BpReward): { top: string; sub: string } {
  if (r.kind === 'cash') return { top: String(r.amount), sub: 'DINERO' };
  if (r.kind === 'coins') return { top: r.amount.toLocaleString('es-CL'), sub: 'MONEDAS' };
  if (r.kind === 'coins2v2') return { top: r.amount.toLocaleString('es-CL'), sub: 'MONEDAS 2V2' };
  if (r.kind === 'rays') return { top: `${r.amount} ${r.amount === 1 ? 'RAYO' : 'RAYOS'}`, sub: 'PARA LA ZONA' };
  if (r.kind === 'chest') return { top: 'COFRE', sub: 'COFRE NORMAL' };
  if (r.kind === 'character') return { top: r.name.toUpperCase(), sub: r.color ? 'PERSONAJE · ESTILO DORADO' : r.style ? 'PERSONAJE · ESTILO ORO' : 'PERSONAJE NUEVO' };
  if (r.kind === 'mystery') return { top: 'PREMIO OCULTO', sub: '' };
  const sub = r.item.startsWith('emote:') ? (EMOTE_ANIM[r.item.split(':')[1] as EmoteKind] ? 'REACCIÓN LEGENDARIA' : 'REACCIÓN') : r.item.startsWith('charge:') ? 'CARGANDO GOLPE' : r.item.startsWith('style:') ? 'EFECTO PELOTA' : 'ESTILO';
  return { top: r.name.replace('Estilo ', '').toUpperCase(), sub };
}
