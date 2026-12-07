import Phaser from 'phaser';
import { CATALOG, type PlayableSkinId, skinById } from '../characters/catalog';
import type { SkinId } from '../characters/skins';
import { equippedEmotes, isLegendaryEmote, LEGENDARY_EMOTE_VARIANTS, MAX_EQUIPPED_EMOTES, ownedEmotes, type EmoteKind } from '../domain/emotes';
import { toggleEquippedEmote } from '../domain/operations';
import { commit, getPlayer } from '../domain/playerStore';
import { sfx } from '../fx/sfx';
import { installTapSound } from '../fx/uiSound';
import { emoteStill, queueEmoteArt } from '../ui/Emotes';
import { FONT } from '../ui/theme';
import { backButton } from '../ui/ui';

const WIDTH = 680;
const COLLECTION_TOP = 386;
const COLLECTION_COLUMNS = 4;
const ROW_HEIGHT = 116;
const COLUMN_WIDTH = 600 / COLLECTION_COLUMNS;
const NAMES: Record<EmoteKind, string> = {
  happy: 'RISA', cool: 'PENSANDO', wow: 'ENOJO', cry: 'LLORANDO', shades: 'LENTES', treasure: 'TESORO',
};

export class EmoteLoadoutScene extends Phaser.Scene {
  static readonly KEY = 'EmoteLoadout';
  private skin: PlayableSkinId = 'nxo';

  constructor() {
    super(EmoteLoadoutScene.KEY);
  }

  init(data?: { skin?: SkinId }) {
    const { equipped, owned } = getPlayer();
    const selected = CATALOG.find(({ id }) => id === data?.skin && owned.includes(`skin:${id}`));
    this.skin = selected?.id ?? skinById(equipped.skin).id;
  }

  preload() {
    const { owned } = getPlayer();
    const variants = LEGENDARY_EMOTE_VARIANTS.filter(({ item }) => owned.includes(item));
    queueEmoteArt(this.load, [this.skin, ...variants.map(({ skin }) => skin)]);
  }

  create() {
    installTapSound(this);
    this.cameras.main.setBackgroundColor('#0d1530').fadeIn(200);
    const skin = this.skin;
    const bg = this.add.graphics();
    const root = this.add.container();
    const grid = this.add.container();
    const maskShape = this.make.graphics({}, false);
    const mask = maskShape.createGeometryMask();
    grid.setMask(mask);
    const viewport = this.add.zone(0, 0, 0, 0);
    let entryActions: ((() => void) | undefined)[] = [];
    let viewportHeight = 0;
    let scroll = 0;
    const setScroll = (next: number) => {
      const rows = Math.ceil(entryActions.length / COLLECTION_COLUMNS);
      scroll = Phaser.Math.Clamp(next, 0, Math.max(0, rows * ROW_HEIGHT - viewportHeight));
      grid.setY((COLLECTION_TOP - scroll) * root.scaleY);
    };
    const fit = () => {
      const { width, height } = this.scale;
      bg.clear().fillGradientStyle(0x242951, 0x112845, 0x101628, 0x0d1530).fillRect(0, 0, width, height);
      const scale = Math.min(width / WIDTH, height / (COLLECTION_TOP + ROW_HEIGHT));
      root.setPosition((width - WIDTH * scale) / 2, 0).setScale(scale);
      grid.setX(root.x).setScale(scale);
      viewportHeight = height / scale - COLLECTION_TOP;
      const top = COLLECTION_TOP * scale;
      maskShape.clear().fillStyle(0xffffff).fillRect(root.x, top, WIDTH * scale, height - top);
      viewport.setPosition(width / 2, (top + height) / 2).setSize(WIDTH * scale, height - top);
      setScroll(scroll);
    };
    fit();
    viewport.setInteractive();
    let drag: { pointer: Phaser.Input.Pointer; x: number; y: number; scroll: number; moved: boolean } | undefined;
    viewport.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      drag = { pointer, x: pointer.x, y: pointer.y, scroll, moved: false };
    });
    const move = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer !== pointer || !pointer.isDown) return;
      drag.moved ||= Math.hypot(pointer.x - drag.x, pointer.y - drag.y) > 10 * root.scaleY;
      if (drag.moved) setScroll(drag.scroll - (pointer.y - drag.y) / root.scaleY);
    };
    viewport.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer !== pointer || drag.moved ||
        Math.hypot(pointer.x - drag.x, pointer.y - drag.y) > 10 * root.scaleY) return;
      const col = Math.floor(((pointer.x - grid.x) / root.scaleX - 40) / COLUMN_WIDTH);
      const row = Math.floor((pointer.y - grid.y) / (ROW_HEIGHT * root.scaleY));
      if (col >= 0 && col < COLLECTION_COLUMNS && row >= 0) entryActions[row * COLLECTION_COLUMNS + col]?.();
    });
    viewport.on('wheel', (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) => setScroll(scroll + dy / root.scaleY));
    const release = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer === pointer) drag = undefined;
    };
    this.input.on('pointermove', move);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.scale.on('resize', fit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', fit);
      this.input.off('pointermove', move);
      this.input.off('pointerup', release);
      this.input.off('pointerupoutside', release);
      grid.clearMask(true);
      maskShape.destroy();
    });

    const label = (x: number, y: number, value: string, size: number, color = '#fff') =>
      this.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);

    const panel = this.add.graphics();
    panel.fillStyle(0x102748, 0.95).fillRoundedRect(24, 109, 632, 170, 24);
    panel.lineStyle(2, 0x335781, 1).strokeRoundedRect(24, 109, 632, 170, 24);
    const title = label(340, 53, 'EMOTES', 50).setLetterSpacing(4);
    const back = backButton(this, 54, 53, () => this.scene.start('Customize'));
    const assignedTitle = label(48, 142, 'EMOTES ASIGNADOS', 26).setOrigin(0, 0.5);
    const count = label(632, 142, '', 22, '#9eecff').setOrigin(1, 0.5);
    const slots = this.add.container();
    const collectionTitle = label(48, 324, 'EMOTES DESBLOQUEADOS', 31).setOrigin(0, 0.5);
    const hint = label(48, 360, '', 20, '#bdd1ed').setOrigin(0, 0.5);
    root.add([panel, title, back, assignedTitle, count, slots, collectionTitle, hint]);

    const toggle = (kind: EmoteKind, selected: boolean) => {
      const result = commit((state) => toggleEquippedEmote(state, skin, kind));
      if (result.ok) {
        if (!selected) sfx(this, 'equipar');
        drawEmotes();
      } else if (result.error === 'emote_limit') hint.setText('Quita un emote para asignar otro.');
    };
    const drawEmotes = () => {
      const player = getPlayer();
      const equipped = equippedEmotes(player, skin);
      const available = ownedEmotes(player.owned, skin);
      const collection = [
        ...available.filter((kind) => !isLegendaryEmote(kind)).map((kind) => ({ kind, skin })),
        ...LEGENDARY_EMOTE_VARIANTS.filter(({ item }) => player.owned.includes(item)),
      ];
      count.setText(`${equipped.length}/${MAX_EQUIPPED_EMOTES}`);
      const emptyHint = 'Consigue emotes en el Pase de Temporada o la Tienda.';
      hint.setText(collection.length ? 'Toca un emote compatible para asignarlo o quitarlo.' : emptyHint);
      slots.removeAll(true);
      grid.removeAll(true);
      entryActions = [];

      const slotStep = 600 / MAX_EQUIPPED_EMOTES;
      for (let i = 0; i < MAX_EQUIPPED_EMOTES; i++) {
        const kind = equipped[i];
        const slot = this.add.container(40 + (i + 0.5) * slotStep, 213);
        const w = slotStep - 12;
        const frame = this.add.graphics();
        frame.fillStyle(kind ? 0x193d52 : 0x0d1e38, 1).fillRoundedRect(-w / 2, -43, w, 86, 15);
        frame.lineStyle(2, kind ? 0x66d6d2 : 0x3b5d80, 1).strokeRoundedRect(-w / 2, -43, w, 86, 15);
        slot.add([frame, kind ? emoteStill(this, 0, 0, kind, skin).setDisplaySize(62, 62) : label(0, -1, '+', 44, '#83bce4')]);
        slot.setSize(w, 86).setInteractive({ useHandCursor: true });
        slot.on('pointerup', () => {
          if (kind) toggle(kind, true);
          else if (equipped.length < available.length) hint.setText('Elige un emote desbloqueado de la lista.');
          else if (!available.length && collection.length) hint.setText('No tienes emotes compatibles con tu personaje.');
          else hint.setText(collection.length ? 'Ya asignaste los emotes disponibles para tu personaje.' : emptyHint);
        });
        slots.add(slot);
      }

      collection.forEach(({ kind, skin: artSkin }, i) => {
        const x = 40 + (i % COLLECTION_COLUMNS + 0.5) * COLUMN_WIDTH;
        const y = 49 + Math.floor(i / COLLECTION_COLUMNS) * ROW_HEIGHT;
        const entry = this.add.container(x, y);
        const compatible = artSkin === skin;
        const selected = compatible && equipped.includes(kind);
        entry.add([
          emoteStill(this, 0, -5, kind, artSkin).setDisplaySize(72, 72),
          label(0, 37, NAMES[kind], 18),
        ]);
        if (isLegendaryEmote(kind)) entry.add(label(0, 56, skinById(artSkin).name.toUpperCase(), 14, '#ffe299'));
        if (selected) entry.add(label(41, -29, '✓', 23, '#91f9d5'));
        entryActions.push(compatible ? () => toggle(kind, selected) : undefined);
        grid.add(entry);
      });
      setScroll(scroll);
    };
    drawEmotes();
  }
}
