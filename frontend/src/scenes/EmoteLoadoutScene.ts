import Phaser from 'phaser';
import { CATALOG } from '../characters/catalog';
import { addPortrait } from '../characters/portrait';
import type { SkinId } from '../characters/skins';
import { EMOTES, equippedEmotes, hasEmoteVariant, isLegendaryEmote, MAX_EQUIPPED_EMOTES, ownedEmotes, type EmoteKind } from '../domain/emotes';
import { toggleEquippedEmote } from '../domain/operations';
import { commit, getPlayer } from '../domain/playerStore';
import { sfx } from '../fx/sfx';
import { installTapSound } from '../fx/uiSound';
import { emoteStill, queueEmoteArt } from '../ui/Emotes';
import { arcadeButton } from '../ui/modeButtons';
import { FONT } from '../ui/theme';

const WIDTH = 680;
const HEIGHT = 1120;
const NAMES: Record<EmoteKind, string> = {
  happy: 'RISA', cool: 'PENSANDO', wow: 'ENOJO', cry: 'LLORANDO', shades: 'LENTES', treasure: 'TESORO',
};

export class EmoteLoadoutScene extends Phaser.Scene {
  static readonly KEY = 'EmoteLoadout';

  constructor() {
    super(EmoteLoadoutScene.KEY);
  }

  private characters() {
    const { equipped, owned } = getPlayer();
    return CATALOG.filter(({ id }) => equipped.skin === id || owned.includes(`skin:${id}`));
  }

  preload() {
    queueEmoteArt(this.load, this.characters().map(({ id }) => id));
  }

  create(data?: { skin?: SkinId }) {
    installTapSound(this);
    this.cameras.main.setBackgroundColor('#0d1530').fadeIn(200);
    const roster = this.characters();
    const initial = data?.skin ?? getPlayer().equipped.skin;
    let index = Math.max(0, roster.findIndex(({ id }) => id === initial));
    const bg = this.add.graphics();
    const root = this.add.container();
    const fit = () => {
      const { width, height } = this.scale;
      bg.clear().fillGradientStyle(0x242951, 0x112845, 0x101628, 0x0d1530).fillRect(0, 0, width, height);
      const scale = Math.min(width / WIDTH, height / HEIGHT);
      root.setPosition((width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2).setScale(scale);
    };
    fit();
    this.scale.on('resize', fit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off('resize', fit));

    const label = (x: number, y: number, value: string, size: number, color = '#fff') =>
      this.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);

    const art = this.add.graphics();
    art.fillStyle(0x102748, 0.87).fillRoundedRect(24, 108, 632, 332, 28);
    art.lineStyle(2, 0x335781, 1).strokeRoundedRect(24, 108, 632, 332, 28);
    art.fillStyle(0x25547e, 0.56).fillCircle(340, 249, 108);
    art.lineStyle(2, 0x69d8ff, 0.46).strokeCircle(340, 249, 115);
    art.fillStyle(0x12203c, 0.95).fillRoundedRect(24, 468, 632, 602, 28);
    art.lineStyle(2, 0x335781, 1).strokeRoundedRect(24, 468, 632, 602, 28);
    const portrait = this.add.container();
    const cards = this.add.container();
    const title = label(340, 53, 'EMOTES', 50).setLetterSpacing(4);
    const name = label(340, 406, '', 38);
    const count = label(340, 510, '', 30, '#9eecff');
    const hint = label(340, 1034, '', 23, '#bdd1ed');
    const back = arcadeButton(this, 65, 54, 76, 62, '‹', () => this.scene.start('Customize'), { palette: 'blue', noShadow: true });
    const prev = arcadeButton(this, 111, 259, 76, 60, '‹', () => move(-1), { palette: 'blue', noShadow: true });
    const next = arcadeButton(this, 569, 259, 76, 60, '›', () => move(1), { palette: 'blue', noShadow: true });
    prev.setVisible(roster.length > 1);
    next.setVisible(roster.length > 1);
    root.add([art, title, back, portrait, name, prev, next, count, cards, hint]);

    if (!roster.length) {
      hint.setText('Desbloquea un personaje para equipar emotes.');
      return;
    }

    const drawCards = () => {
      const { id } = roster[index];
      const player = getPlayer();
      const equipped = equippedEmotes(player, id);
      const available = ownedEmotes(player.owned, id);
      count.setText(`${equipped.length}/${MAX_EQUIPPED_EMOTES} EQUIPADOS`);
      hint.setText(available.length ? 'Toca un emote para equiparlo o quitarlo.' : 'Consigue emotes en el Pase de Batalla o la Tienda.');
      cards.removeAll(true);
      EMOTES.forEach((kind, i) => {
        const x = 146 + (i % 3) * 194;
        const y = 652 + Math.floor(i / 3) * 224;
        const card = this.add.container(x, y);
        const canEquip = available.includes(kind);
        const selected = equipped.includes(kind);
        const exists = hasEmoteVariant(kind, id);
        const border = selected ? 0x6df5ca : canEquip ? 0x5d9ad2 : 0x394967;
        const frame = this.add.graphics();
        frame.fillStyle(selected ? 0x183f4a : 0x182642, 1).fillRoundedRect(-86, -98, 172, 196, 18);
        frame.lineStyle(selected ? 3 : 2, border, 1).strokeRoundedRect(-86, -98, 172, 196, 18);
        if (isLegendaryEmote(kind) && exists) {
          frame.lineStyle(2, 0xd9a849, canEquip ? 1 : 0.55).strokeCircle(0, -29, 43);
        }
        card.add(frame);
        if (exists) {
          const face = emoteStill(this, 0, -29, kind, id).setDisplaySize(78, 78).setAlpha(canEquip ? 1 : 0.38);
          card.add(face);
        } else {
          card.add(label(0, -29, '—', 38, '#7584a2'));
        }
        const status = selected ? 'EQUIPADO' : canEquip ? 'DISPONIBLE' : exists ? 'BLOQUEADO' : 'SIN VARIANTE';
        card.add([
          label(0, 37, NAMES[kind], 24),
          label(0, 69, status, 17, selected ? '#91f9d5' : canEquip ? '#a7dcff' : '#aab7d2'),
        ]);
        if (canEquip) {
          card.setSize(172, 196).setInteractive({ useHandCursor: true });
          card.on('pointerup', () => {
            if (roster[index].id !== id) return;
            const result = commit((state) => toggleEquippedEmote(state, id, kind));
            if (result.ok) {
              if (!selected) sfx(this, 'equipar');
              drawCards();
            } else if (result.error === 'emote_limit') {
              hint.setText('Quita un emote para equipar otro.');
            }
          });
        }
        cards.add(card);
      });
    };

    const showCharacter = () => {
      const character = roster[index];
      name.setText(character.name.toUpperCase());
      portrait.removeAll(true);
      const image = addPortrait(this, character.id, 340, 378, 250);
      if (image) portrait.add(image);
      drawCards();
    };

    function move(direction: number) {
      index = Phaser.Math.Wrap(index + direction, 0, roster.length);
      showCharacter();
    }

    showCharacter();
  }
}
