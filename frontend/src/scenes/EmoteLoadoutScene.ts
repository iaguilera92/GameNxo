import Phaser from 'phaser';
import { CATALOG, type PlayableSkinId, skinById } from '../characters/catalog';
import type { SkinId } from '../characters/skins';
import { COMMON_EMOTE_VARIANTS, equippedEmotes, LEGENDARY_EMOTE_VARIANTS, MAX_EQUIPPED_EMOTES, ownedEmoteVariants, type EmoteKind } from '../domain/emotes';
import { toggleEquippedEmote } from '../domain/operations';
import { commit, getPlayer } from '../domain/playerStore';
import type { ItemRarity } from '../domain/shopCatalog';
import type { ItemId } from '../domain/player';
import type { EmoteSkin } from '../domain/emotes';
import { sfx } from '../fx/sfx';
import { installTapSound } from '../fx/uiSound';
import { bakeGraphics, dropBaked } from '../ui/bakeGraphics';
import { EMOTE_ANIM, emoteStill, emoteTexture, ensureEmoteAnims, queueEmoteArt } from '../ui/Emotes';
import { RARITY_STYLE, drawRarityFrame } from '../ui/rarity';
import { FONT } from '../ui/theme';
import { backButton } from '../ui/ui';

/**
 * REACCIONES (PERSONALIZAR › REACCIONES). (09-12-2026, usuario) Rediseño: fondo de la Tienda (fondo-pase.webp), panel de las 6 ASIGNADAS
 * y la colección AGRUPADA POR RAREZA (LEGENDARIAS arriba, COMUNES debajo), cada grupo con su título, cuántas tienes y tarjetas con el
 * marco de su rareza (las que tienes primero). Tocar una reacción la asigna o la quita; las bloqueadas no se asignan.
 *
 * Todo se dibuja en un espacio de WIDTH de ancho que se escala a la pantalla. La lista se desplaza (arrastre / rueda) bajo el panel.
 * Los fondos de las tarjetas se pintan una vez en texturas (bakeGraphics) y se liberan al salir.
 */
const WIDTH = 680;
/** y donde empieza la lista (bajo el panel de las asignadas) */
const COLLECTION_TOP = 322;
const COLS = 4;
const CELL_W = 142;
const CELL_H = 156;
const GAP = 10;
const GRID_X = (WIDTH - (COLS * CELL_W + (COLS - 1) * GAP)) / 2;
const SECTION_H = 62;
const BAKE = 'emote-loadout-';
const NAVY = 0x0b1733;
const NAMES: Record<EmoteKind, string> = {
  happy: 'RISA', cool: 'PENSANDO', wow: 'ENOJO', cry: 'LLORANDO', furious: 'FURIOSO', laugh2: 'RISA 2', nervous: 'NERVIOSO', heartbreak: 'CORAZÓN ROTO', shades: 'LENTES', treasure: 'TESORO',
};
/**
 * Grupos de la colección. Las reacciones solo distinguen LEGENDARIAS (animadas, LEGENDARY_EMOTES) y COMUNES: las comunes no tienen rareza
 * en el catálogo, así que llevan el marco DEFAULT.
 */
const GROUPS: { title: string; rarity: ItemRarity; css: string; variants: readonly { kind: EmoteKind; skin: EmoteSkin; item: ItemId }[] }[] = [
  { title: 'LEGENDARIAS', rarity: 'legendaria', css: '#ffd76a', variants: LEGENDARY_EMOTE_VARIANTS },
  { title: 'COMUNES', rarity: 'default', css: '#dce6f7', variants: COMMON_EMOTE_VARIANTS },
];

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
    queueEmoteArt(this.load, CATALOG.filter(({ id }) => id !== 'gus').map(({ id }) => id));
    // (09-12-2026, usuario) el fondo de la Tienda (y del Pase)
    if (!this.textures.exists('pase-fondo')) this.load.image('pase-fondo', 'assets/fondo-pase.webp');
  }

  /** Fondo de tarjeta pintado una vez (sombra, cuerpo marino, marco de su rareza; asignada = aro verde; bloqueada = más oscura). */
  private cellBg(w: number, h: number, rarity: ItemRarity, state: 'on' | 'sel' | 'off') {
    const PAD = 30;
    const r = 18;
    return bakeGraphics(this, `${BAKE}cell-${w}x${h}-${rarity}-${state}`, { x0: -PAD, y0: -PAD, w: w + PAD * 2, h: h + PAD * 2 }, 1.5, (g) => {
      g.fillStyle(0x000000, 0.35).fillRoundedRect(3, 5, w, h, r);
      g.fillStyle(state === 'off' ? 0x070e20 : NAVY, 0.94).fillRoundedRect(0, 0, w, h, r);
      g.fillStyle(0x1b2d5c, state === 'off' ? 0.2 : 0.45).fillRoundedRect(3, 3, w - 6, 34, { tl: r - 3, tr: r - 3, bl: 0, br: 0 });
      if (state !== 'off') drawRarityFrame(g, 0, 0, w, h, r, rarity, true, true);
      else g.lineStyle(2, 0x2b3a5c, 1).strokeRoundedRect(0, 0, w, h, r);
      if (state === 'sel') {
        g.lineStyle(4, 0x24c25a, 1).strokeRoundedRect(-5, -5, w + 10, h + 10, r + 4);
        g.fillStyle(0x24c25a, 0.1).fillRoundedRect(0, 0, w, h, r);
      }
    });
  }

  create() {
    installTapSound(this);
    this.cameras.main.setBackgroundColor('#0d1530').fadeIn(200);
    const skin = this.skin;
    // fondo de la Tienda, cubriendo la pantalla (sin él, el degradado de antes)
    const bgImg = this.textures.exists('pase-fondo') ? this.add.image(0, 0, 'pase-fondo') : null;
    const bgFill = this.add.graphics();
    const grid = this.add.container();
    // cabecera y panel de las asignadas por encima de la lista (la lista pasa por debajo, con su máscara)
    const root = this.add.container().setDepth(10);
    const maskShape = this.make.graphics({}, false);
    const mask = maskShape.createGeometryMask();
    grid.setMask(mask);
    const viewport = this.add.zone(0, 0, 0, 0);
    /** zonas tocables de la lista (coordenadas de la lista) */
    let hits: { x: number; y: number; w: number; h: number; act?: () => void; preview?: { kind: EmoteKind; skin: string } }[] = [];
    let contentH = 0;
    let viewportHeight = 0;
    let scroll = 0;
    const setScroll = (next: number) => {
      scroll = Phaser.Math.Clamp(next, 0, Math.max(0, contentH - viewportHeight));
      grid.setY((COLLECTION_TOP - scroll) * root.scaleY);
    };
    const fit = () => {
      const { width, height } = this.scale;
      if (bgImg) bgImg.setPosition(width / 2, height / 2).setScale(Math.max(width / bgImg.width, height / bgImg.height));
      else bgFill.clear().fillGradientStyle(0x242951, 0x112845, 0x101628, 0x0d1530).fillRect(0, 0, width, height);
      const scale = Math.min(width / WIDTH, height / (COLLECTION_TOP + CELL_H + SECTION_H));
      root.setPosition((width - WIDTH * scale) / 2, 0).setScale(scale);
      grid.setX(root.x).setScale(scale);
      viewportHeight = height / scale - COLLECTION_TOP;
      const top = COLLECTION_TOP * scale;
      maskShape.clear().fillStyle(0xffffff).fillRect(0, top, width, height - top);
      viewport.setPosition(width / 2, (top + height) / 2).setSize(width, height - top);
      setScroll(scroll);
    };
    fit();
    viewport.setInteractive();
    let drag: { pointer: Phaser.Input.Pointer; x: number; y: number; scroll: number; moved: boolean } | undefined;
    // (09-12-2026, usuario) MANTENER PRESIONADA una reacción LEGENDARIA: vista previa grande y animada mientras se mantiene (al soltar se cierra y no la asigna)
    let preview: Phaser.GameObjects.Container | undefined;
    let holdTimer: Phaser.Time.TimerEvent | undefined;
    const closePreview = () => {
      holdTimer?.remove();
      holdTimer = undefined;
      if (!preview) return false;
      preview.destroy();
      preview = undefined;
      return true;
    };
    const openPreview = (kind: EmoteKind, artSkin: string) => {
      closePreview();
      ensureEmoteAnims(this);
      const { width, height } = this.scale;
      const key = emoteTexture(this, kind, artSkin);
      const c = this.add.container(0, 0).setDepth(9000);
      const dim = this.add.rectangle(0, 0, width, height, 0x02060f, 0.78).setOrigin(0);
      const size = Math.min(width, height) * 0.62;
      const ring = this.add.graphics();
      ring.fillStyle(0x0b1838, 0.95).fillCircle(width / 2, height / 2, size * 0.62);
      ring.lineStyle(6, 0xffd76a, 1).strokeCircle(width / 2, height / 2, size * 0.62);
      const a = EMOTE_ANIM[kind];
      const face = this.add.sprite(width / 2, height / 2, key, a ? a.still : undefined).setDisplaySize(size, size);
      if (a && this.anims.exists(`${key}-intro`)) {
        face.play(`${key}-intro`);
        face.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => face.active && this.anims.exists(`${key}-loop`) && face.play(`${key}-loop`));
      }
      const name = this.add.text(width / 2, height / 2 + size * 0.62 + 34, `${NAMES[kind]} · ${skinById(artSkin as PlayableSkinId).name.toUpperCase()}`, { fontFamily: FONT, fontSize: '30px', color: '#ffd76a', stroke: '#061431', strokeThickness: 6 }).setOrigin(0.5);
      c.add([dim, ring, face, name]);
      c.setAlpha(0);
      this.tweens.add({ targets: c, alpha: 1, duration: 140 });
      this.tweens.add({ targets: face, scale: { from: face.scale * 0.8, to: face.scale }, duration: 220, ease: 'Back.easeOut' });
      sfx(this, 'equipar');
      preview = c;
    };
    viewport.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      drag = { pointer, x: pointer.x, y: pointer.y, scroll, moved: false };
      holdTimer?.remove();
      holdTimer = this.time.delayedCall(420, () => {
        holdTimer = undefined;
        if (drag?.pointer !== pointer || drag.moved || !pointer.isDown) return;
        const lx = (pointer.x - grid.x) / grid.scaleX;
        const ly = (pointer.y - grid.y) / grid.scaleY;
        const h = hits.find((q) => lx >= q.x && lx <= q.x + q.w && ly >= q.y && ly <= q.y + q.h);
        if (h?.preview) openPreview(h.preview.kind, h.preview.skin);
      });
    });
    const move = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer !== pointer || !pointer.isDown) return;
      drag.moved ||= Math.hypot(pointer.x - drag.x, pointer.y - drag.y) > 10 * root.scaleY;
      if (drag.moved && !preview) holdTimer?.remove();
      if (drag.moved) setScroll(drag.scroll - (pointer.y - drag.y) / root.scaleY);
    };
    viewport.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (closePreview()) return; // se soltó tras la vista previa: no la asigna
      if (drag?.pointer !== pointer || drag.moved || Math.hypot(pointer.x - drag.x, pointer.y - drag.y) > 10 * root.scaleY) return;
      const lx = (pointer.x - grid.x) / grid.scaleX;
      const ly = (pointer.y - grid.y) / grid.scaleY;
      hits.find((h) => lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h)?.act?.();
    });
    viewport.on('wheel', (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) => setScroll(scroll + dy / root.scaleY));
    const release = (pointer: Phaser.Input.Pointer) => {
      if (drag?.pointer === pointer) drag = undefined;
      this.time.delayedCall(0, closePreview); // (tras el pointerup del visor, que mira si había vista previa)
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
      dropBaked(this, BAKE);
    });

    const label = (x: number, y: number, value: string, size: number, color = '#fff', stroke = 0) =>
      this.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color, ...(stroke ? { stroke: '#061431', strokeThickness: stroke } : {}) }).setOrigin(0.5);

    // ---------------------------------------------------------------- cabecera: VOLVER (el de siempre) y el título
    const title = label(WIDTH / 2, 53, 'REACCIONES', 46, '#ffffff', 7).setLetterSpacing(4);
    const titleLine = this.add.graphics();
    titleLine.fillStyle(0xffd23f, 1).fillRoundedRect(WIDTH / 2 - 70, 82, 140, 4, 2);
    const back = backButton(this, 54, 53, () => this.scene.start('Customize'));

    // ---------------------------------------------------------------- panel de las ASIGNADAS
    const PX = 24;
    const PY = 104;
    const PW = WIDTH - PX * 2;
    const PH = 200;
    const panel = bakeGraphics(this, `${BAKE}panel`, { x0: -20, y0: -20, w: PW + 40, h: PH + 40 }, 1.5, (g) => {
      g.fillStyle(0x000000, 0.4).fillRoundedRect(3, 6, PW, PH, 24);
      g.lineStyle(8, 0x3a7bff, 0.18).strokeRoundedRect(0, 0, PW, PH, 24);
      g.fillStyle(NAVY, 0.95).fillRoundedRect(0, 0, PW, PH, 24);
      g.fillStyle(0x1b2d5c, 0.5).fillRoundedRect(3, 3, PW - 6, 52, { tl: 21, tr: 21, bl: 0, br: 0 });
      g.lineStyle(3, 0x3a7bff, 1).strokeRoundedRect(0, 0, PW, PH, 24);
    }).setPosition(PX - 20, PY - 20);
    const assignedTitle = label(PX + 24, PY + 30, 'ASIGNADAS', 26, '#ffffff', 4).setOrigin(0, 0.5).setLetterSpacing(2);
    const countBg = this.add.graphics();
    const count = label(PX + PW - 42, PY + 30, '', 20, '#9eecff');
    const slots = this.add.container();
    const hint = label(WIDTH / 2, PY + PH - 20, '', 16, '#bdd1ed');
    root.add([panel, title, titleLine, back, assignedTitle, countBg, count, slots, hint]);

    const toggle = (kind: EmoteKind, artSkin: string, selected: boolean) => {
      const result = commit((state) => toggleEquippedEmote(state, kind, artSkin));
      if (result.ok) {
        if (!selected) sfx(this, 'equipar');
        drawEmotes();
      } else if (result.error === 'emote_limit') hint.setText('Quita una reacción para asignar otra.').setColor('#ffd76a');
    };

    const drawEmotes = () => {
      const player = getPlayer();
      const equipped = equippedEmotes(player, skin);
      // (09-12-2026, usuario) cada reacción es de su personaje: bloqueada hasta ganar ESA (Pase, MAESTRÍA)
      const available = ownedEmoteVariants(player.owned);
      const isOn = (kind: EmoteKind, artSkin: string) => equipped.some((e) => e.kind === kind && e.skin === artSkin);
      count.setText(`${equipped.length}/${MAX_EQUIPPED_EMOTES}`);
      countBg.clear().fillStyle(0x0a1638, 1).fillRoundedRect(count.x - 34, count.y - 15, 68, 30, 15).lineStyle(2, 0x3fc9e0, 0.9).strokeRoundedRect(count.x - 34, count.y - 15, 68, 30, 15);
      hint.setText(available.length ? 'Toca una reacción para asignarla o quitarla (hasta 6).' : 'Consigue reacciones en el Pase de Temporada o la Tienda.').setColor('#bdd1ed');
      slots.removeAll(true);
      grid.removeAll(true);
      hits = [];

      // las 6 asignadas
      const slotStep = (PW - 32) / MAX_EQUIPPED_EMOTES;
      for (let i = 0; i < MAX_EQUIPPED_EMOTES; i++) {
        const emote = equipped[i];
        const w = slotStep - 10;
        const h = 92;
        const slot = this.add.container(PX + 16 + (i + 0.5) * slotStep, PY + 106);
        const bgS = bakeGraphics(this, `${BAKE}slot-${emote ? 1 : 0}`, { x0: -w / 2 - 6, y0: -h / 2 - 6, w: w + 12, h: h + 12 }, 1.5, (g) => {
          g.fillStyle(emote ? 0x123a4c : 0x08142c, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 16);
          g.lineStyle(emote ? 3 : 2, emote ? 0x5fe3d4 : 0x2c4a70, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
          if (emote) g.fillStyle(0xffffff, 0.06).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, 26, { tl: 13, tr: 13, bl: 0, br: 0 });
        });
        slot.add(bgS);
        if (emote) slot.add(emoteStill(this, 0, -2, emote.kind, emote.skin).setDisplaySize(64, 64));
        else slot.add(label(0, -2, '+', 40, '#4f7fb0'));
        slot.setSize(w, h).setInteractive({ useHandCursor: true });
        slot.on('pointerup', () => {
          if (emote) toggle(emote.kind, emote.skin, true);
          else hint.setText(available.length ? 'Elige una reacción de la lista.' : 'No tienes reacciones desbloqueadas.').setColor('#ffd76a');
        });
        slots.add(slot);
      }

      // la colección, por rareza
      let y = 10;
      for (const grp of GROUPS) {
        const list = grp.variants
          .map((v) => ({ ...v, unlocked: player.owned.includes(v.item) }))
          // las que tienes primero; dentro, el orden de siempre
          .sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
        const owned = list.filter((v) => v.unlocked).length;
        // título del grupo: nombre de la rareza con una línea de su color a cada lado y "tienes / total"
        const RS = RARITY_STYLE[grp.rarity];
        const cy = y + SECTION_H / 2;
        const t = label(GRID_X + 4, cy, grp.title, 26, grp.css, 5).setOrigin(0, 0.5).setLetterSpacing(3);
        const c = label(WIDTH - GRID_X - 4, cy, `${owned}/${list.length}`, 18, grp.css, 4).setOrigin(1, 0.5);
        const line = this.add.graphics();
        line.lineStyle(2, RS.main, 0.75).lineBetween(t.x + t.width + 16, cy, c.x - c.width - 16, cy);
        line.fillStyle(RS.main, 1).fillCircle(t.x + t.width + 16, cy, 3).fillCircle(c.x - c.width - 16, cy, 3);
        grid.add([line, t, c]);
        y += SECTION_H;
        list.forEach(({ kind, skin: artSkin, unlocked }, i) => {
          const x = GRID_X + (i % COLS) * (CELL_W + GAP);
          const cyy = y + Math.floor(i / COLS) * (CELL_H + GAP);
          const selected = unlocked && isOn(kind, artSkin);
          const cell = this.add.container(x, cyy);
          cell.add(this.cellBg(CELL_W, CELL_H, grp.rarity, !unlocked ? 'off' : selected ? 'sel' : 'on'));
          const face = emoteStill(this, CELL_W / 2, 62, kind, artSkin).setDisplaySize(84, 84);
          if (!unlocked) face.setAlpha(0.28);
          cell.add(face);
          cell.add(label(CELL_W / 2, 118, NAMES[kind], 17, unlocked ? '#ffffff' : '#8796b3', 3));
          cell.add(label(CELL_W / 2, 138, skinById(artSkin).name.toUpperCase(), 13, unlocked ? grp.css : '#6c7a96'));
          if (selected) {
            const ck = this.add.graphics({ x: CELL_W - 16, y: 16 });
            ck.fillStyle(0x06112b, 1).fillCircle(0, 0, 14).fillStyle(0x24c25a, 1).fillCircle(0, 0, 11.5);
            ck.lineStyle(3.5, 0xffffff, 1).beginPath().moveTo(-5.5, 0).lineTo(-1.5, 4).lineTo(6, -4.5).strokePath();
            cell.add(ck);
          }
          if (!unlocked) {
            const lock = this.add.graphics({ x: CELL_W / 2, y: 58 });
            lock.fillStyle(0x071124, 0.85).fillRoundedRect(-21, -24, 42, 40, 10);
            lock.lineStyle(4, 0xc5d2e5, 1).beginPath().arc(0, -8, 8, Math.PI, 0).strokePath();
            lock.lineBetween(-8, -8, -8, -2).lineBetween(8, -8, 8, -2);
            lock.fillStyle(0xc5d2e5, 1).fillRoundedRect(-12, -3, 24, 16, 4);
            cell.add(lock);
          }
          grid.add(cell);
          hits.push({ x, y: cyy, w: CELL_W, h: CELL_H, ...(grp.rarity === 'legendaria' ? { preview: { kind, skin: artSkin } } : {}), act: unlocked ? () => toggle(kind, artSkin, selected) : () => hint.setText('Bloqueada: se gana en el Pase o la Tienda.').setColor('#ffd76a') });
        });
        y += Math.ceil(list.length / COLS) * (CELL_H + GAP) + 18;
      }
      contentH = y + 30;
      setScroll(scroll);
    };
    drawEmotes();
  }
}
