import Phaser from 'phaser';
import { awaitOp, playOp } from '../net/gameOps';
import { addPortrait } from '../characters/portrait';
import { MASTERY_STYLE, MASTERY_THRESHOLDS, masteryLevel, masteryProgress, masteryReward, masteryStyleItem, passiveOf } from '../domain/characterPassives';
import type { SkinId } from '../characters/skins';
import type { EmoteKind } from '../domain/emotes';
import { mysteryIcon } from '../ui/mysteryIcon';
import { markTutorialSeen } from '../domain/operations';
import { showRewarded } from '../ads/ads';
import { commit, getPlayer } from '../domain/playerStore';
import { GUIDE } from '../domain/tutorial';
import { applyCharColor } from '../fx/CharColorFx';
import { sfx } from '../fx/sfx';
import { comboMasteryBonus } from '../logic/Combo';
import { addFadedCharacterCardFace, characterCardTexture } from '../ui/characterCard';
import { showRewardReveal } from '../ui/DailyLoginButton';
import { arcadeButton } from '../ui/modeButtons';
import { refitWhenFontsReady } from '../ui/fitText';
import { PASSIVE_LABEL, openPassiveDialog, skinName } from '../ui/passiveInfo';
import { drawCardShine } from '../ui/shapes';
import { FONT } from '../ui/theme';
import { titleNotice } from '../ui/TutorialDialog';
import { backButton, flatButton } from '../ui/ui';
import { coin2v2Image, coinIcon } from '../ui/wheelArt';
import { emoteStill, queueEmoteArt } from '../ui/Emotes';
import { drawCashIcon } from './BattlePassScene';

export interface MasteryGain {
  skin: string;
  before: number;
  after: number;
}

type MasterySceneData = { gain: MasteryGain; onContinue: () => void } | { skin: string; points: number };

const EMOTE_LABEL: Partial<Record<EmoteKind, string>> = { happy: 'DE RISA', cool: 'PENSANDO', wow: 'ENOJADO', cry: 'LLORANDO', furious: 'FURIOSO', laugh2: 'DE RISA', nervous: 'NERVIOSO', heartbreak: 'CORAZÓN ROTO' };
const WIDTH = 680;
const ROW_HEIGHT = 124;
const FINAL_ROW_HEIGHT = 324;
const EMOTE_ROW_HEIGHT = 248;
const BAR_X = -262;
const BAR_WIDTH = 13;
/**
 * (10-12-2026, usuario: "las monedas están encima del texto Nivel 6") en las cards de una sola fila, "Nivel N" va a la izquierda (x −181, hasta ~−136) y
 * los premios en el resto de la card: centrados en PRIZE_CX, PRIZE_STEP entre ellos (con 3 premios el primero quedaba en −135, sobre el texto)
 */
const PRIZE_CX = 50;
const PRIZE_STEP = 115;
const CARD_WIDTH = 632;
const CARD_TOP = 125;
const CARD_SCALE = CARD_WIDTH / 2172;
const GOLD = 0xffd36a;
const CYAN = 0x58f4e6;
const HEX = [
  { x: 0, y: -36 }, { x: 31.2, y: -18 }, { x: 31.2, y: 18 },
  { x: 0, y: 36 }, { x: -31.2, y: 18 }, { x: -31.2, y: -18 },
];
const HEX_INNER = HEX.map(({ x, y }) => ({ x: x * 0.76, y: y * 0.76 }));

export class MasteryScene extends Phaser.Scene {
  static readonly KEY = 'Mastery';

  constructor() {
    super(MasteryScene.KEY);
  }

  preload() {
    if (!this.textures.exists('ob-card')) this.load.image('ob-card', 'assets/ui/perfil-pj.webp');
    if (!this.textures.exists('daily-coins-art')) this.load.image('daily-coins-art', 'assets/monedas.webp');
    if (!this.textures.exists('daily-cash-art')) this.load.image('daily-cash-art', 'assets/billetes.webp');
    for (const side of ['izq', 'der']) {
      const key = `pase-laurel-${side}`;
      if (!this.textures.exists(key)) this.load.image(key, `assets/pase/laurel-${side}.webp`);
    }
    queueEmoteArt(this.load, ['nxo', 'mai', 'mat', 'isa', 'jun', 'net', 'zac', 'rin', 'flo']);
  }

  create(data: MasterySceneData) {
    const gain = 'gain' in data ? data.gain : { skin: data.skin, before: data.points, after: data.points };
    const viewing = !('gain' in data);
    const trackTop = viewing ? 351 : 390;
    // (05-12-2026, usuario) el nivel 10 da el estilo DORADO de cada personaje con estilos de color (antes solo NXO)
    const goldTrack = !!masteryStyleItem(gain.skin);
    const close = () => {
      if ('gain' in data) {
        this.scene.stop();
        data.onContinue();
      } else this.scene.start('Customize');
    };
    const passive = passiveOf(gain.skin);
    if (!passive) {
      close();
      return;
    }

    const stadium = this.textures.exists('menu-bg') ? this.add.image(0, 0, 'menu-bg') : undefined;
    const background = this.add.graphics();
    const root = this.add.container();
    const add = (...objects: Phaser.GameObjects.GameObject[]) => root.add(objects);
    const label = (x: number, y: number, value: string, size: number, color = '#f8f7ff') =>
      this.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#0b1032', strokeThickness: 4 }).setOrigin(0.5);
    const cashArt = (x: number, y: number, size: number) => {
      if (this.textures.exists('cash-pack')) return this.add.image(x, y, 'cash-pack').setDisplaySize(size, size);
      const icon = this.add.graphics({ x, y });
      drawCashIcon(icon, size / 46);
      return icon;
    };
    const rewardTokens = (y: number, { coins, coins2v2, cash }: ReturnType<typeof masteryReward>) => {
      // en la fila del título (y 0) los premios van a la derecha de "Nivel N"; debajo de él (emote, estilo final), centrados en la card
      const inline = y === 0;
      const tokens = this.add.container(inline ? PRIZE_CX : 0, y);
      // Cada premio es un grupo centrado de icono + cantidad. Espaciado uniforme para que
      // las monedas 1v1 y 2v2 no choquen cuando el nivel incluye también dinero.
      const count = cash ? 3 : 2;
      const step = inline && cash ? PRIZE_STEP : 135;
      const first = -((count - 1) * step) / 2;
      const rewardX = (index: number) => first + index * step;
      const amount = (value: number, color: string) => {
        const text = label(16, 0, `+${value}`, 23, color).setOrigin(0, 0.5);
        refitWhenFontsReady(text, () => text.setScale(Math.min(1, 40 / text.width)));
        return text;
      };
      const iconX = -24;
      const solo = this.add.container(rewardX(0), 0, [coinIcon(this, iconX, 0, 24), amount(coins, '#ffe5aa')]);
      const duo = this.add.container(rewardX(1), 0, [coin2v2Image(this, iconX, 0, 24), amount(coins2v2, '#e2cbff')]);
      const bills = cash ? this.add.container(rewardX(2), 0, [cashArt(iconX, 0, 50), amount(cash, '#adffd1')]) : undefined;
      tokens.add([solo, duo]);
      if (bills) tokens.add(bills);
      return { tokens };
    };
    this.cameras.main.setBackgroundColor('#10112a').fadeIn(200, 0, 0, 0);
    const art = this.add.graphics();
    const title = label(0, 39, 'MAESTRÍA DE PERSONAJE', 34).setLetterSpacing(0.7);
    title.setShadow(0, 3, '#631baa', 4, true, true);
    add(art, title);
    refitWhenFontsReady(title, () => title.setScale(Math.min(1, 410 / title.width)));
    for (const [side, x] of [['izq', -229], ['der', 229]] as const) {
      const key = `pase-laurel-${side}`;
      if (this.textures.exists(key)) {
        const leaf = this.add.image(x, 42, key);
        leaf.setScale(49 / leaf.height);
        add(leaf);
      }
    }
    add(flatButton(this, 293, 40, 44, 42, 'i', () => openPassiveDialog(this, gain.skin, { points: current.points, detail: 'mastery' }), { fontSize: 26 }));

    const cardX = (x: number) => -CARD_WIDTH / 2 + x * CARD_SCALE;
    const cardY = (y: number) => CARD_TOP + y * CARD_SCALE;
    if (this.textures.exists('ob-card')) {
      add(this.add.image(0, CARD_TOP, characterCardTexture(this, gain.skin)).setOrigin(0.5, 0).setDisplaySize(CARD_WIDTH, 724 * CARD_SCALE));
    }
    const faceTop = CARD_TOP - 22;
    const face = addFadedCharacterCardFace(this, gain.skin, cardX(60), faceTop, cardX(700) - cardX(60), cardY(650) - faceTop);
    if (face) add(face);
    const textX = cardX(745);
    const passiveBonus = label(cardX(1140), cardY(340), '', 19, '#ffe38a');
    const passiveText = label(textX, cardY(440), `Pasiva: ${PASSIVE_LABEL[passive.id].toLowerCase()}`, 19).setOrigin(0, 0.5);
    const comboText = label(textX, cardY(533), '', 19, '#f3bcff').setOrigin(0, 0.5);
    const fitPassiveBonus = () => passiveBonus.setScale(Math.min(1, 210 / Math.max(1, passiveBonus.width)));
    const fitCombo = () => comboText.setScale(Math.min(1, 264 / Math.max(1, comboText.width)));
    refitWhenFontsReady(passiveBonus, fitPassiveBonus);
    refitWhenFontsReady(passiveText, () => passiveText.setScale(Math.min(1, 284 / Math.max(1, passiveText.width))));
    refitWhenFontsReady(comboText, fitCombo);
    const showLevel = (value: number) => {
      passiveBonus.setText(`${passive.name} +${value}%`);
      comboText.setText(`Combo: Potencia devolución ${comboMasteryBonus(value)}%`);
      fitPassiveBonus();
      fitCombo();
    };
    const comboInfo = flatButton(this, textX + 289, comboText.y, 30, 27, 'i',
      () => openPassiveDialog(this, gain.skin, { points: current.points, detail: 'combo' }), { fontSize: 18 });
    const name = label(cardX(1062), cardY(152), skinName(gain.skin).toUpperCase(), 38).setLetterSpacing(1);
    refitWhenFontsReady(name, () => name.setScale(Math.min(1, 186 / name.width)));
    const heading = label(0, 352, '', 24, '#ffdb91');
    add(name, passiveBonus, passiveText, comboText, comboInfo, heading);

    const target = masteryProgress(gain.after);
    const leveledUp = target.level > masteryLevel(gain.before);
    const pending = new Set(getPlayer().masteryPending?.[gain.skin] ?? []);
    const track = this.add.container();
    const maskShape = this.make.graphics({}, false);
    const mask = maskShape.createGeometryMask();
    track.setMask(mask);
    const line = this.add.graphics();
    track.add(line);
    const footer = this.add.container();
    add(footer);

    const current = { points: gain.before };
    let unlockAnimating = leveledUp;
    let ready = false;
    let closing = false;
    let reveal: Phaser.GameObjects.Container | undefined;

    let trackLength = 0;
    const rows = MASTERY_THRESHOLDS.map((point, i) => {
      const number = i + 1;
      const gold = goldTrack && number === MASTERY_STYLE.level;
      const rewardData = masteryReward(number);
      const emote = rewardData.mystery;
      const height = gold ? FINAL_ROW_HEIGHT : emote ? EMOTE_ROW_HEIGHT : ROW_HEIGHT;
      const y = trackLength + height / 2;
      trackLength += height;

      const badge = this.add.container(BAR_X, y);
      const badgeArt = this.add.graphics();
      const badgeNumber = label(0, 0, String(number), 32);
      badge.add([badgeArt, badgeNumber]);

      const reward = this.add.container(67, y);
      const plate = this.add.graphics();
      const h = gold ? 140 : emote ? 100 : 46;
      const w = 241;
      const paintPlate = (collected = false) => {
        plate.clear();
        plate.fillStyle(0x090d25, 0.92).fillRoundedRect(-w, -h + 5, w * 2, h * 2, 16);
        plate.fillStyle(collected ? 0x245952 : gold ? 0x3b2456 : 0x252450, 0.98).fillRoundedRect(-w, -h, w * 2, h * 2, 16);
        plate.fillStyle(collected ? 0xa1ffc1 : 0x8f58e7, collected ? 0.12 : 0.14).fillRoundedRect(-w + 3, -h + 3, w * 2 - 6, h - 3, 13);
      };
      paintPlate();
      let plateCollected = false;
      const setPlateCollected = (collected: boolean) => {
        if (plateCollected === collected) return;
        plateCollected = collected;
        paintPlate(collected);
      };
      const claimBackground = this.add.graphics().setVisible(false);
      claimBackground.lineStyle(14, 0xffad17, 0.2).strokeRoundedRect(-w, -h, w * 2, h * 2, 16);
      claimBackground.lineStyle(8, 0xffd62e, 0.48).strokeRoundedRect(-w, -h, w * 2, h * 2, 16);
      claimBackground.fillStyle(0xc27009, 1).fillRoundedRect(-w, -h, w * 2, h * 2, 16);
      claimBackground.fillStyle(0xffa616, 1).fillRoundedRect(-w + 3, -h + 3, w * 2 - 6, h * 2 - 8, 13);
      claimBackground.fillStyle(0xffd42c, 1).fillRoundedRect(-w + 4, -h + 4, w * 2 - 8, h * 2 - 16, 12);
      claimBackground.fillStyle(0xffef65, 1).fillRoundedRect(-w + 4, -h + 4, w * 2 - 8, h - 4,
        { tl: 12, tr: 12, bl: 0, br: 0 });
      claimBackground.lineStyle(2, 0xffffc0, 0.94).lineBetween(-w + 19, -h + 5, w - 19, -h + 5);
      const border = this.add.graphics();
      const shine = this.add.graphics();
      const disabledVeil = this.add.graphics();
      disabledVeil.fillStyle(0x111728, 0.48).fillRoundedRect(-w, -h, w * 2, h * 2, 16);
      const lock = this.add.graphics();
      lock.fillStyle(0x111831, 0.92).fillCircle(0, 0, 23);
      lock.lineStyle(2, 0x8f9fc9, 0.8).strokeCircle(0, 0, 22);
      lock.lineStyle(3, 0xe0e9ff, 1).strokeRoundedRect(-7, -14, 14, 17, 7);
      lock.fillStyle(0xe0e9ff, 1).fillRoundedRect(-11, -5, 22, 18, 4);
      lock.fillStyle(0x23294c, 1).fillCircle(0, 3, 2.5).fillRect(-1, 3, 2, 5);
      lock.setScale(1.18);
      const rewardTitle = label(-181, 0, `Nivel ${number}`, 24);
      refitWhenFontsReady(rewardTitle, () => rewardTitle.setScale(Math.min(1, 90 / rewardTitle.width)));
      const prizes = rewardTokens(gold ? 99 : emote ? 68 : 0, rewardData);
      reward.add([plate, claimBackground, shine, rewardTitle, prizes.tokens]);
      if (emote) {
        // (05-12-2026, usuario) PREMIO OCULTO, como en el Pase (no se muestra la reacción hasta cobrarlo)
        reward.add(mysteryIcon(this, 0, -24, 100));
      }
      if (gold) {
        // (17-12-2026) El premio del nivel 10 une visualmente el personaje con el bono que completa:
        // el texto queda a su izquierda, ambos agrupados en el centro de la tarjeta.
        const comboReward = label(-105, 55, '100% COMBO', 21, '#f3bcff').setLetterSpacing(0.5);
        refitWhenFontsReady(comboReward, () => comboReward.setScale(Math.min(1, 132 / Math.max(1, comboReward.width))));
        reward.add(comboReward);
        const prizePortrait = addPortrait(this, gain.skin as SkinId, 57, 57, 166);
        if (prizePortrait) {
          applyCharColor(prizePortrait, MASTERY_STYLE.color, gain.skin);
          reward.add(prizePortrait);
        }
      }
      reward.add([disabledVeil, border, lock]);
      track.add([badge, reward]);
      return { number, point, y, badge, badgeArt, badgeNumber, reward, rewardTitle, prizes, claimBackground, disabledVeil, border, lock, gold, shine, setPlateCollected, w, h };
    });
    // El primer punto sube directamente al nivel 1. Dale un tramo visible antes de su insignia para que ese llenado no sea instantáneo.
    const firstLevelStart = Math.max(0, rows[0].y - ROW_HEIGHT / 2);
    const sweep = { v: 0 };
    const shineTween = (pending.size > 0 || target.level > masteryLevel(gain.before)) ? this.tweens.add({
      targets: sweep, v: 1, duration: 2000, repeat: -1, repeatDelay: 1100, ease: 'Sine.easeInOut',
      onUpdate: () => {
        for (const { shine, w, h } of rows) {
          if (!shine.visible) continue;
          drawCardShine(shine, w * 2, h * 2, sweep.v, 0.36);
          const sparkle = (x: number, y: number, offset: number) => {
            const a = Math.sin(Math.PI * ((sweep.v + offset) % 1)) ** 4;
            const r = 4 + a * 7;
            shine.fillStyle(0xfffff0, a).fillPoints([
              { x, y: y - r }, { x: x + 2, y: y - 2 }, { x: x + r, y },
              { x: x + 2, y: y + 2 }, { x, y: y + r }, { x: x - 2, y: y + 2 },
              { x: x - r, y }, { x: x - 2, y: y - 2 },
            ], true);
          };
          sparkle(-w + 26, -h + 6, 0.23);
          sparkle(w - 28, -h + 6, 0.7);
          sparkle(w - 62, h - 6, 0.42);
        }
      },
    }) : undefined;

    const unlockFrom = rows[target.level - 2]?.y ?? rows[0].y;
    const masteryUnlockFrom = target.level === 1 ? firstLevelStart : unlockFrom;
    const unlockTo = rows[Math.max(0, target.level - 1)].y;
    const paintTrack = () => {
      const progress = masteryProgress(current.points);
      const start = firstLevelStart;
      const from = rows[progress.level - 1]?.y ?? start;
      const to = rows[progress.level]?.y ?? from;
      const base = rows[progress.level - 1]?.point ?? 0;
      const marker = unlockAnimating
        ? Phaser.Math.Linear(masteryUnlockFrom, unlockTo, (current.points - gain.before) / (gain.after - gain.before))
        : Phaser.Math.Linear(from, to, progress.max ? 1 : (current.points - base) / progress.need);
      line.clear();
      const end = rows[rows.length - 1].y;
      const left = BAR_X - BAR_WIDTH / 2;
      line.fillStyle(0x0b1032, 1).fillRoundedRect(left - 5, start, BAR_WIDTH + 10, end - start, 8);
      line.fillStyle(0x686a9e, 0.62).fillRoundedRect(left, start, BAR_WIDTH, end - start, 6);
      const fillHeight = marker - start;
      if (fillHeight > 0) {
        line.fillStyle(CYAN, 0.25).fillRoundedRect(left - 4, start, BAR_WIDTH + 8, fillHeight, Math.min(6, fillHeight / 2));
        line.fillStyle(CYAN, 1).fillRoundedRect(left, start, BAR_WIDTH, fillHeight, Math.min(6, fillHeight / 2));
        line.fillStyle(0xe5fffe, 0.72).fillRect(BAR_X - 1.5, start, 3, fillHeight);
      }
      if (unlockAnimating && marker > masteryUnlockFrom) {
        const length = marker - masteryUnlockFrom;
        line.fillStyle(0x64eaff, 0.32).fillRoundedRect(BAR_X - 13, masteryUnlockFrom, 26, length, Math.min(12, length / 2));
        line.fillStyle(0xf1ffff, 0.94).fillRoundedRect(BAR_X - 3, masteryUnlockFrom, 6, length, Math.min(3, length / 2));
        line.fillStyle(0x58f4e6, 0.25).fillCircle(BAR_X, marker, 18);
        line.fillStyle(0xaffff9, 0.55).fillCircle(BAR_X, marker, 11);
        line.fillStyle(0xffffff, 1).fillCircle(BAR_X, marker, 5);
      }
      const highlighted = Math.min(progress.level, rows.length - 1);
      rows.forEach(({ number, point, y, badge, badgeArt, badgeNumber, reward, rewardTitle, claimBackground, disabledVeil, border, lock, gold, shine, setPlateCollected, w, h }, i) => {
        const reached = current.points >= point;
        const unlocking = unlockAnimating && number === target.level;
        const claimable = reached && pending.has(number) && !unlocking;
        const collected = reached && !pending.has(number);
        const next = unlocking || (!progress.max && i === highlighted);
        const locked = !reached && !next;
        const featured = next || claimable;
        const edge = next ? GOLD : claimable ? CYAN : collected ? 0x479f98 : 0x777cab;
        const badgeFill = next ? 0x352339 : collected ? 0x245952 : 0x141941;
        badge.setScale(next ? 1.16 : claimable ? 1.07 : collected ? 0.88 : 1);
        badgeArt.clear().fillStyle(badgeFill, 1).fillPoints(HEX, true);
        badgeArt.lineStyle(next ? 12 : 7, edge, next ? 0.28 : 0.19).strokePoints(HEX, true, true);
        badgeArt.lineStyle(next ? 3.4 : 2.4, next ? 0xfff1ae : edge, 1).strokePoints(HEX, true, true);
        badgeArt.fillStyle(next ? 0xffd96a : edge, next ? 0.16 : 0.08).fillPoints(HEX_INNER, true);
        badgeArt.lineStyle(next ? 2.2 : 1.4, next ? 0xfff8cf : edge, next ? 0.9 : 0.45).strokePoints(HEX_INNER, true, true);
        if (next) {
          badgeArt.fillStyle(0xfff3a0, 0.22).fillCircle(0, -10, 8);
          badgeArt.fillStyle(0xffffff, 0.7).fillCircle(-8, -18, 3);
        }
        badgeNumber.setColor(next ? '#fff1ae' : claimable ? '#ddfffb' : collected ? '#bde2d9' : '#c1c8e3');
        // (10-12-2026, usuario: "la línea se va a la derecha mientras baja" / "las cards deben estar centradas") todas las cards del MISMO tamaño y
        // centradas (antes 0,88 / 0,96 / 1,05 según su estado, desde el centro: los bordes quedaban a distinta distancia de la línea). El estado se lee
        // por el color, el borde, el brillo y el candado
        reward.setScale(1);
        reward.setAlpha(featured || collected ? 1 : 0.87);
        setPlateCollected(collected);
        rewardTitle.setColor(next ? '#ffe891' : claimable ? '#fff6c8' : '#d0d6ef');
        claimBackground.setVisible(claimable);
        disabledVeil.setVisible(locked);
        border.clear().lineStyle(next || claimable ? 3.5 : 1.8, next ? GOLD : claimable ? 0xffed8a : gold && !collected ? 0xab825b : 0x777cab, 0.95)
          .strokeRoundedRect(-w, -h, w * 2, h * 2, 16);
        lock.setVisible(locked);
        shine.setVisible(next || claimable);
        if (next) line.fillStyle(GOLD, 1).fillTriangle(BAR_X + 55, y, BAR_X + 43, y - 8, BAR_X + 43, y + 8);
      });
    };

    const viewport = this.add.zone(0, 0, 1, 1).setOrigin(0.5, 0).setDepth(-1).setInteractive();
    let viewportHeight = 0;
    let scroll = 0;
    const setScroll = (offset: number) => {
      scroll = Phaser.Math.Clamp(offset, 0, Math.max(0, trackLength - viewportHeight));
      track.y = (trackTop - scroll) * root.scaleY;
    };
    const fit = () => {
      const { width, height } = this.scale;
      const scale = Math.min(width / WIDTH, height / (viewing ? 622 : 780));
      const halfWidth = width / (2 * scale);
      const footerHeight = viewing ? 0 : 82;
      viewportHeight = height / scale - trackTop - footerHeight;
      stadium?.setPosition(width / 2, height / 2).setScale(Math.max(width / stadium.width, height / stadium.height));
      background.clear().fillStyle(0x151336, stadium ? 0.4 : 1).fillRect(0, 0, width, height);
      background.fillGradientStyle(0x251657, 0x10164e, 0x27124e, 0x111b42, 0.47, 0.43, 0.83, 0.77).fillRect(0, 0, width, height);
      art.clear().fillStyle(0x101037, 0.87).fillRect(-halfWidth, 0, halfWidth * 2, 76);
      root.setPosition(width / 2, 0).setScale(scale);
      track.setX(root.x).setScale(scale);
      footer.setY(height / scale);
      const heightPx = viewportHeight * scale;
      maskShape.clear().fillRect(0, trackTop * scale, width, heightPx);
      viewport.setPosition(width / 2, 0).setSize(width, height - footerHeight * scale);
      setScroll(unlockAnimating ? (masteryUnlockFrom + unlockTo - viewportHeight) / 2 : scroll);
    };
    const back = () => {
      if (closing || reveal) return;
      closing = true;
      window.history.back();
    };
    const rewardAt = (pointer: Phaser.Input.Pointer) => {
      if (!viewing && !ready) return undefined;
      const scale = root.scaleY;
      if (pointer.y < trackTop * scale || pointer.y >= (trackTop + viewportHeight) * scale) return undefined;
      const x = (pointer.x - track.x) / scale;
      const y = (pointer.y - track.y) / scale;
      return rows.find((row) => pending.has(row.number) && current.points >= row.point &&
        Math.abs(row.reward.x - x) <= row.w * row.reward.scaleX &&
        Math.abs(row.y - y) <= row.h * row.reward.scaleY)?.number;
    };
    let drag: { pointer: Phaser.Input.Pointer; x: number; y: number; scroll: number; prize?: number; moved: boolean } | undefined;
    viewport.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (reveal || unlockAnimating) return;
      drag = { pointer, x: pointer.x, y: pointer.y, scroll, prize: rewardAt(pointer), moved: false };
    });
    viewport.on('wheel', (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) => {
      if (!unlockAnimating) setScroll(scroll + dy);
    });
    const move = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer !== pointer || !pointer.isDown) return;
      drag.moved ||= Math.hypot(drag.x - pointer.x, drag.y - pointer.y) > 10 * root.scaleY;
      if (drag.moved) setScroll(drag.scroll + (drag.y - pointer.y) / root.scaleY);
    };
    const cancelDrag = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer === pointer) drag = undefined;
    };
    let masteryClaiming = false;
    const endDrag = (pointer: Phaser.Input.Pointer) => {
      if (viewing && drag?.pointer === pointer && drag.x <= this.scale.width / 4) {
        const dx = pointer.x - drag.x;
        const dy = Math.abs(pointer.y - drag.y);
        if (dx >= Math.max(100 * root.scaleY, dy * 1.8)) back();
      }
      const prize = drag?.prize;
      if (!closing && !reveal && drag?.pointer === pointer && !drag.moved && prize !== undefined &&
        Math.hypot(drag.x - pointer.x, drag.y - pointer.y) <= 10 * root.scaleY && rewardAt(pointer) === prize) {
        // (cambio 834) el cobro va por el servidor (el PREMIO OCULTO lo sortea él): se espera su respuesta; sin conexión no se cobra
        if (masteryClaiming) return cancelDrag(pointer);
        masteryClaiming = true;
        void (async () => {
        const reply = await awaitOp('maestria.cobrar', [gain.skin, prize]);
        masteryClaiming = false;
        if (!this.sys.isActive()) return;
        if (!reply.ok) {
          if (reply.error === 'sin_conexion') {
            const t = this.add.text(this.scale.width / 2, this.scale.height * 0.86, 'Sin conexión. Toca otra vez', { fontFamily: FONT, fontSize: '26px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(100);
            this.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 400, onComplete: () => t.destroy() });
          }
          return;
        }
        const result = { ok: true as const, ...(reply.out as { given: boolean; styleGranted?: boolean; emote?: EmoteKind; dupCash?: number }) };
        if (result.ok) {
          pending.delete(prize);
          if (pending.size === 0) shineTween?.stop();
          paintTrack();
          if (result.given) {
            sfx(this, 'power-up');
            const rewardData = masteryReward(prize);
            // premio oculto sin reacciones nuevas: el dinero de compensación se ve en la pantalla del premio
            reveal = showRewardReveal(this, { ...rewardData, cash: rewardData.cash + (result.dupCash ?? 0) }, () => {
              reveal?.destroy();
              reveal = undefined;
            }, {
              title: '¡PREMIO DE MAESTRÍA!',
              subtitle: `${skinName(gain.skin).toUpperCase()} · NIVEL ${prize}`,
              // (03-12-2026, usuario) x2: con el anuncio se duplican monedas, monedas 2V2 y dinero (una vez por nivel; sin anuncios no sale)
              ...(rewardData.coins + rewardData.coins2v2 + rewardData.cash > 0 ? {
                onDouble: async (animateDouble: () => void) => {
                  if (!(await showRewarded('mastery_reward_bonus'))) return false;
                  const bonus = playOp('maestria.anuncio', [gain.skin, prize]); // (cambio 834) por el servidor
                  if (!bonus.ok || !(bonus.out as { given: boolean }).given) return false;
                  animateDouble();
                  return true;
                },
              } : {}),
              ...(result.emote ? {
                style: {
                  label: `REACCIÓN ${EMOTE_LABEL[result.emote] ?? ''}`.trim(),
                  art: (x, feetY, height) => emoteStill(this, x, feetY - height / 2, result.emote!, gain.skin).setDisplaySize(height, height),
                },
              } : result.styleGranted ? {
                style: {
                  label: `${skinName(gain.skin).toUpperCase()} DORADO`,
                  art: (x, feetY, height) => {
                    const portrait = addPortrait(this, gain.skin as SkinId, x, feetY, height);
                    if (portrait) applyCharColor(portrait, MASTERY_STYLE.color, gain.skin);
                    return portrait;
                  },
                },
              } : {}),
            });
          }
        }
        })();
      }
      cancelDrag(pointer);
    };
    this.input.on('pointermove', move);
    this.input.on('pointerup', endDrag);
    this.input.on('pointerupoutside', cancelDrag);
    fit();
    const firstPending = Math.min(...pending);
    if (!unlockAnimating) {
      const focus = pending.size ? firstPending - 1 : Math.min(target.level, rows.length - 1);
      setScroll(rows[focus].y - viewportHeight / 2);
    }
    this.scale.on('resize', fit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', fit);
      this.input.off('pointermove', move);
      this.input.off('pointerup', endDrag);
      this.input.off('pointerupoutside', cancelDrag);
      mask.destroy();
      maskShape.destroy();
    });

    showLevel(masteryLevel(gain.before));
    if (!viewing) heading.setText('+1 PUNTO DE MAESTRÍA');
    paintTrack();

    if (viewing) {
      add(backButton(this, -WIDTH / 2 + 54, 40, back));
      // La flecha, Escape y Atrás comparten la entrada que devuelve a Personalizar.
      window.history.pushState(window.history.state, '');
      const escape = (event: KeyboardEvent) => {
        if (!event.repeat) back();
      };
      this.input.keyboard?.on('keydown-ESC', escape);
      window.addEventListener('popstate', close, { once: true });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.input.keyboard?.off('keydown-ESC', escape);
        window.removeEventListener('popstate', close);
      });
      if (!getPlayer().tutorial?.includes(GUIDE.masteryInfo)) {
        titleNotice(this, {
          title: 'RECOMPENSAS DE MAESTRÍA',
          pages: ['Gana partidas con este personaje para subir su maestría y conseguir recompensas.'],
        });
        commit((state) => markTutorialSeen(state, GUIDE.masteryInfo));
      }
      return;
    }

    const button = arcadeButton(this, 0, -42, 400, 64, 'VOLVER', () => {
      if (!ready || closing || reveal) return;
      closing = true;
      close();
    }, { palette: 'yellow', noShadow: true, shape: 'rounded' });
    footer.add(button.setAlpha(0.45));

    this.tweens.add({
      targets: current,
      points: gain.after,
      delay: 320,
      duration: 1320,
      ease: 'Sine.easeInOut',
      onStart: () => sfx(this, 'exp-simple'),
      onUpdate: () => paintTrack(),
      onComplete: () => {
        current.points = gain.after;
        unlockAnimating = false;
        paintTrack();
        showLevel(target.level);
        if (leveledUp) {
          heading.setText(target.max ? '¡MAESTRÍA COMPLETADA!' : `¡MAESTRÍA NIVEL ${target.level}!`).setColor('#ffd36a');
          const unlocked = rows[target.level - 1];
          if (pending.has(target.level)) {
            sfx(this, 'power-up');
            unlocked.claimBackground.setAlpha(0);
            this.tweens.add({ targets: unlocked.claimBackground, alpha: 1, duration: 420, ease: 'Cubic.easeOut' });
            this.tweens.add({ targets: unlocked.badge, scale: 1.21, duration: 240, yoyo: true, ease: 'Sine.easeOut',
              onComplete: enableBack });
            return;
          }
        }
        enableBack();
      },
    });
    function enableBack() {
      ready = true;
      button.setAlpha(1);
    }
  }
}
