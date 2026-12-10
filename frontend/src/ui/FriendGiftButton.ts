import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { roundedPoly } from './shapes';
import { coinIcon, drawGiftIcon, drawXpIcon } from './wheelArt';
import { coin2v2Icon } from './PlayEntry2v2';
import { drawCashIcon } from '../scenes/BattlePassScene';
import { FRIEND_GIFT_EVENT, friendsRepository } from './FriendsDialog';
import { applyFriendGift, type FriendGift, type FriendGiftKind } from '../domain/friends';
import { commit } from '../domain/playerStore';
import { sfx } from '../fx/sfx';

/** lo que dieron los regalos abiertos, por tipo (el menú lo hace llegar a sus cards) */
export interface GiftTotals {
  coins: number;
  coins2v2: number;
  xp: number;
  cash: number;
}

/**
 * (27-11-2026, usuario) REGALOS DE AMIGOS en el menú principal: card verde (como el REGALO GRATIS de la tienda) con la caja que se mueve y
 * Dice REGALO (uno) o REGALOS con un círculo rojo y el NÚMERO (varios); ya no dice de quién ni muestra una acción extra.
 * Al tocarla se abren TODOS: pantalla oscura con la LISTA de regalos (como el PREMIO DIARIO: cada uno su tarjeta con imagen, "+N", qué es y
 * el nombre del amigo si cabe) y, al continuar, cada premio vuela a su card del menú (`onGain`: monedas, monedas 2V2, EXP; el dinero sube su
 * contador). Mientras se ve la lista, los contadores del menú esperan (registry wheel.open, igual que con la ruleta).
 */
export function friendGiftButton(scene: Phaser.Scene, x: number, y: number, onGain: (t: GiftTotals) => void, onToast: (m: string) => void, w = 102, h = 84) {
  let c: Phaser.GameObjects.Container | null = null;
  let busy = false;
  const build = () => {
    c?.destroy();
    c = null;
    const gifts = friendsRepository().load().gifts;
    const n = gifts.length;
    if (!n) return;
    const box = scene.add.container(x, y).setDepth(50);
    c = box;
    const k = 14 * (h / 136) + 4;
    const shape = roundedPoly([[-w / 2 + k, -h / 2], [w / 2, -h / 2], [w / 2 - k, h / 2], [-w / 2, h / 2]], 14);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35).fillPoints(shape.map((p) => ({ x: p.x + 4, y: p.y + 7 })), true);
    g.lineStyle(10, 0x6fe88a, 0.25).strokePoints(shape, true, true);
    g.fillStyle(0x1f8a3a, 1).fillPoints(shape, true);
    g.fillStyle(0x6fe88a, 0.45).fillPoints(shape.filter((p) => p.y < 0).map((p) => ({ x: p.x * 0.97, y: p.y * 0.96 })), true);
    g.lineStyle(3, 0xb6ffc6, 1).strokePoints(shape, true, true);
    const ic = scene.add.graphics({ y: -6 }).setScale(h / 150);
    drawGiftIcon(ic, 40);
    scene.tweens.add({ targets: ic, angle: { from: -7, to: 7 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const label = scene.add.text(0, h / 2 - 13, n > 1 ? 'REGALOS' : 'REGALO', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#0a3a18', strokeThickness: 3 }).setOrigin(0.5);
    fitText(label, w - 22, 0.5);
    box.add([g, ic, label]);
    // varios: círculo rojo con el número, que late (como el del PASE)
    if (n > 1) {
      const b = scene.add.container(w / 2 - 6, -h / 2 + 4);
      const bg = scene.add.graphics();
      bg.fillStyle(0x0a1638, 1).fillCircle(0, 0, 15).fillStyle(0xff3b4f, 1).fillCircle(0, 0, 12);
      b.add([bg, scene.add.text(0, 0, String(Math.min(99, n)), { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5)]);
      box.add(b);
      scene.tweens.add({ targets: b, scale: 1.2, duration: 380, yoyo: true, repeat: -1 });
    }
    box.setSize(w, h).setInteractive({ useHandCursor: true });
    box.on('pointerup', () => {
      if (busy) return;
      busy = true;
      box.disableInteractive();
      void openAll(gifts.map((x) => x.id));
    });
  };

  /** abre todos los regalos (el servidor entrega cada uno una vez), los suma y muestra la lista */
  const openAll = async (ids: string[]) => {
    const repo = friendsRepository();
    const got: FriendGift[] = [];
    for (const id of ids) {
      const gft = await repo.takeGift(id);
      if (gft) got.push(gft);
    }
    if (!scene.sys.isActive()) return;
    if (!got.length) {
      busy = false;
      onToast('Sin conexión: prueba otra vez');
      return build();
    }
    // los contadores del menú esperan a que se cierre la lista (como con la ruleta) y luego ven llegar cada premio
    scene.registry.set('wheel.open', true);
    const totals: GiftTotals = { coins: 0, coins2v2: 0, xp: 0, cash: 0 };
    const shown: FriendGift[] = [];
    for (const gft of got) {
      const res = gft.applied ? { ok: true as const } : commit((s) => applyFriendGift(s, gft));
      if (!res.ok) continue;
      totals[gft.kind] += gft.amount;
      shown.push(gft);
    }
    c?.destroy();
    c = null;
    giftListReveal(scene, shown, () => {
      scene.registry.set('wheel.open', false);
      busy = false;
      if (!scene.sys.isActive()) return;
      build();
      onGain(totals);
    });
  };

  build();
  // un regalo nuevo (botón TEST de AMIGOS en modo desarrollo, o la lista que llega del servidor): la card se rehace sin reiniciar el menú
  const onNew = () => !busy && build();
  scene.events.on(FRIEND_GIFT_EVENT, onNew);
  // (27-11-2026) con servidor: al entrar al menú y cada minuto se pide la lista (te marca EN LÍNEA y trae regalos y solicitudes nuevas)
  const poll = () => void friendsRepository().refresh().then(() => scene.sys.isActive() && scene.events.emit(FRIEND_GIFT_EVENT));
  poll();
  const timer = scene.time.addEvent({ delay: 60_000, loop: true, callback: poll });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(FRIEND_GIFT_EVENT, onNew);
    timer.remove(false);
    if (busy) scene.registry.set('wheel.open', false);
  });
  return { rebuild: build };
}

const KIND_NAME: Record<FriendGiftKind, string> = { coins: 'MONEDAS', coins2v2: 'MONEDAS 2V2', xp: 'EXP', cash: 'DINERO' };

/** imagen de cada premio, de radio ~r */
function giftArt(scene: Phaser.Scene, kind: FriendGiftKind, x: number, y: number, r: number): Phaser.GameObjects.GameObject {
  if (kind === 'coins') {
    if (scene.textures.exists('daily-coins-art')) {
      const im = scene.add.image(x, y, 'daily-coins-art');
      return im.setScale((r * 2.2) / Math.max(im.width, im.height));
    }
    return coinIcon(scene, x, y, r);
  }
  if (kind === 'coins2v2') return coin2v2Icon(scene, x, y, r);
  if (kind === 'cash' && scene.textures.exists('cash-pack')) {
    const im = scene.add.image(x, y, 'cash-pack');
    return im.setScale((r * 2.1) / Math.max(im.width, im.height));
  }
  const g = scene.add.graphics({ x, y });
  if (kind === 'xp') drawXpIcon(g, r);
  else drawCashIcon(g, r / 18);
  return g;
}

/** (09-12-2026) color de cada tipo de premio en su tarjeta: [principal, claro, oscuro] */
const KIND_COL: Record<FriendGiftKind, [number, number, number]> = {
  coins: [0xffc83a, 0xffe9a0, 0x7a4a00],
  coins2v2: [0xb06bff, 0xe0c4ff, 0x3f1680],
  xp: [0x4ad9ff, 0xc2f3ff, 0x0b4a78],
  cash: [0x46e07a, 0xc0ffd2, 0x0d5a28],
};
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * Pantalla de los regalos abiertos.
 * (09-12-2026, usuario: "no me gusta la actual") REDISEÑO en dos tiempos:
 *  1) una CAJA DE REGALO grande entra rebotando, vibra cada vez más y se ABRE con un destello (aros y chispas);
 *  2) de la caja SALEN VOLANDO las tarjetas a su sitio, una tras otra. Cada tarjeta lleva el COLOR de su premio (monedas oro, 2V2 morado,
 *     EXP cian, dinero verde): arriba una cinta con "DE <AMIGO>", el premio con un halo que late y la cifra que CUENTA desde 0.
 * Hasta 12 a la vista; el resto, "Y N MÁS". Solo dibujo (Graphics, imágenes y tweens; sin preFX).
 */
function giftListReveal(scene: Phaser.Scene, gifts: FriendGift[], onDone: () => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const many = gifts.length > 1;
  const root = scene.add.container(0, 0).setDepth(9400);
  const dark = scene.add.rectangle(0, 0, W, H, 0x01030a, 0.94).setOrigin(0).setInteractive();
  root.add(dark);
  // fondo: rayos lentos verdes/azules y un resplandor suave en el centro
  const cy0 = H * 0.46;
  const rays = scene.add.graphics({ x: W / 2, y: cy0 }).setAlpha(0);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    rays.fillStyle(i % 2 ? 0x3a7bff : 0x35c85a, 0.09).slice(0, 0, Math.max(W, H), a, a + Math.PI / 20, false).fillPath();
  }
  const glow = scene.add.graphics({ x: W / 2, y: cy0 }).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
  for (let k = 6; k >= 1; k--) glow.fillStyle(0x8dffad, 0.05).fillCircle(0, 0, 40 * k);
  root.add([rays, glow]);
  scene.tweens.add({ targets: rays, alpha: 1, duration: 500 });
  scene.tweens.add({ targets: rays, angle: 360, duration: 40_000, repeat: -1 });

  // título (sale con la apertura)
  const titleY = H * 0.13;
  const title = scene.add
    .text(W / 2, titleY, many ? '¡REGALOS!' : '¡REGALO!', { fontFamily: FONT, fontSize: '56px', color: '#ffe35a', stroke: '#061431', strokeThickness: 10 })
    .setOrigin(0.5)
    .setLetterSpacing(2)
    .setShadow(0, 6, '#000000', 8, true, true)
    .setAlpha(0);
  const titleK = title.width > W - 30 ? (W - 30) / title.width : 1;
  title.setScale(titleK * 0.5);
  const sub = scene.add
    .text(W / 2, titleY + 52, many ? `TUS AMIGOS TE ENVIARON ${gifts.length}` : 'UN AMIGO TE ENVIÓ', { fontFamily: FONT, fontSize: '20px', color: '#8dffad', stroke: '#061431', strokeThickness: 5 })
    .setOrigin(0.5)
    .setLetterSpacing(1)
    .setAlpha(0);
  fitText(sub, W - 40, 0.6);
  root.add([title, sub]);

  const prompt = scene.add.text(W / 2, H * 0.92, 'TOCA PARA CONTINUAR', { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(2).setAlpha(0);
  if (prompt.width > W - 40) prompt.setScale((W - 40) / prompt.width);
  root.add(prompt);

  const MAX = 12;
  const list = gifts.slice(0, MAX);
  let ready = false;

  // ---- 2) las tarjetas salen de la caja a su sitio
  const layCards = () => {
    const cols = list.length <= 1 ? 1 : list.length <= 4 ? 2 : 3;
    const rows = Math.ceil(list.length / cols);
    const gap = 14;
    const cw = Math.min(cols === 1 ? 290 : 230, (W - 40 - gap * (cols - 1)) / cols);
    const areaTop = titleY + 92;
    const areaH = H * 0.86 - 50 - areaTop;
    const ch = Math.min(cols === 1 ? 340 : 240, (areaH - gap * (rows - 1)) / rows);
    const top0 = areaTop + (areaH - (rows * ch + (rows - 1) * gap)) / 2;
    const left0 = W / 2 - (cols * cw + (cols - 1) * gap) / 2;
    list.forEach((gft, i) => {
      const [col, light, deep] = KIND_COL[gft.kind];
      const cx = left0 + (i % cols) * (cw + gap) + cw / 2;
      const cyc = top0 + Math.floor(i / cols) * (ch + gap) + ch / 2;
      const delay = 80 + i * 110;
      const card = scene.add.container(W / 2, cy0).setAlpha(0).setScale(0.2).setAngle(Phaser.Math.Between(-25, 25));
      const R = 20;
      const g = scene.add.graphics();
      // sombra, cuerpo azul noche con un velo del color del premio, borde del color y halo exterior suave
      g.fillStyle(0x000000, 0.4).fillRoundedRect(-cw / 2 + 4, -ch / 2 + 7, cw, ch, R);
      g.fillStyle(0x07173f, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, R);
      g.fillStyle(col, 0.14).fillRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, R - 4);
      g.lineStyle(8, col, 0.25).strokeRoundedRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, R + 2);
      g.lineStyle(3.5, col, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, R);
      // cinta de arriba con el nombre del amigo
      const bandH = Math.max(28, Math.min(40, ch * 0.16));
      g.fillStyle(deep, 1).fillRoundedRect(-cw / 2 + 2, -ch / 2 + 2, cw - 4, bandH, { tl: R - 2, tr: R - 2, bl: 0, br: 0 });
      g.fillStyle(col, 0.55).fillRect(-cw / 2 + 2, -ch / 2 + 2 + bandH - 3, cw - 4, 3);
      card.add(g);
      const fromT = scene.add
        .text(0, -ch / 2 + 2 + bandH / 2, `DE ${gft.fromName.toUpperCase()}`, { fontFamily: FONT, fontSize: `${Math.round(Math.min(17, bandH * 0.52))}px`, color: '#ffffff', stroke: '#061431', strokeThickness: 3 })
        .setOrigin(0.5);
      // el nombre del amigo (sin #número): se achica y, si aún no cabe, se corta
      const maxW = cw - 24;
      if (fromT.width > maxW) {
        fromT.setScale(Math.max(0.75, maxW / fromT.width));
        let nm = gft.fromName.toUpperCase();
        while (fromT.displayWidth > maxW && nm.length > 2) {
          nm = nm.slice(0, -1);
          fromT.setText(`DE ${nm}…`);
        }
      }
      card.add(fromT);
      // premio con halo que late y que flota un poco
      const body = ch - bandH;
      const artY = -ch / 2 + bandH + body * 0.36;
      const artR = Math.min(cw, body) * 0.22;
      const halo = scene.add.graphics({ x: 0, y: artY }).setBlendMode(Phaser.BlendModes.ADD);
      for (let k = 4; k >= 1; k--) halo.fillStyle(col, 0.09).fillCircle(0, 0, artR * (0.7 + k * 0.28));
      card.add(halo);
      scene.tweens.add({ targets: halo, scale: { from: 0.92, to: 1.1 }, alpha: { from: 0.7, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const art = giftArt(scene, gft.kind, 0, artY, artR);
      card.add(art);
      scene.tweens.add({ targets: art, y: artY - 4, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 120 });
      // cifra (cuenta desde 0) y qué es
      const amtY = -ch / 2 + bandH + body * 0.72;
      const final = `+${gft.amount.toLocaleString('es-CL')}`;
      const amt = scene.add.text(0, amtY, final, { fontFamily: FONT, fontSize: `${Math.round(Math.min(40, body * 0.2))}px`, color: css(light), stroke: '#061431', strokeThickness: 7 }).setOrigin(0.5);
      fitText(amt, cw - 24, 0.5); // medido con la cifra final
      const amtK = amt.scaleX;
      amt.setText('+0');
      const what = scene.add
        .text(0, -ch / 2 + bandH + body * 0.9, KIND_NAME[gft.kind], { fontFamily: FONT, fontSize: `${Math.round(Math.min(17, body * 0.085))}px`, color: css(col), stroke: '#061431', strokeThickness: 4 })
        .setOrigin(0.5)
        .setLetterSpacing(1.5);
      fitText(what, cw - 24, 0.6);
      card.add([amt, what]);
      root.add(card);
      scene.tweens.add({ targets: card, x: cx, y: cyc, angle: 0, alpha: 1, scale: 1, delay, duration: 520, ease: 'Back.easeOut' });
      scene.tweens.addCounter({
        from: 0,
        to: gft.amount,
        delay: delay + 300,
        duration: Math.min(900, 300 + gft.amount * 4),
        ease: 'Cubic.easeOut',
        onUpdate: (tw) => amt.active && amt.setText(`+${Math.round(tw.getValue() ?? 0).toLocaleString('es-CL')}`),
        onComplete: () => {
          if (!amt.active) return;
          amt.setText(final);
          scene.tweens.add({ targets: amt, scale: { from: amtK * 1.25, to: amtK }, duration: 260, ease: 'Back.easeOut' });
        },
      });
    });
    if (gifts.length > MAX) {
      root.add(scene.add.text(W / 2, H * 0.86 - 30, `Y ${gifts.length - MAX} MÁS`, { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#061431', strokeThickness: 5 }).setOrigin(0.5));
    }
    sfx(scene, 'recolectar-monedas');
    scene.time.delayedCall(800 + list.length * 110, () => {
      if (!root.active) return;
      ready = true;
      scene.tweens.add({ targets: prompt, alpha: 1, duration: 280, onComplete: () => scene.tweens.add({ targets: prompt, alpha: 0.45, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
    });
  };

  // ---- 1) la caja: entra rebotando, vibra cada vez más y se abre
  const BOX_R = Math.min(70, W * 0.16);
  const boxC = scene.add.container(W / 2, cy0).setScale(0);
  const boxG = scene.add.graphics();
  drawGiftIcon(boxG, BOX_R);
  boxC.add(boxG);
  root.add(boxC);
  const open = () => {
    if (!root.active) return;
    // destello: la caja crece y se desvanece, aros de luz y chispas
    scene.cameras.main.flash(180, 220, 255, 225);
    scene.tweens.add({ targets: boxC, scale: 1.5, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => boxC.destroy() });
    for (let k = 0; k < 2; k++) {
      const ring = scene.add.circle(W / 2, cy0, BOX_R, 0xffffff, 0).setStrokeStyle(6 - k * 2, k ? 0x8dffad : 0xffe35a, 1).setBlendMode(Phaser.BlendModes.ADD);
      root.add(ring);
      scene.tweens.add({ targets: ring, scale: 3.2 + k, alpha: 0, delay: k * 90, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.Between(90, 220);
      const sp = scene.add.circle(W / 2, cy0, Phaser.Math.Between(3, 6), i % 3 ? 0xffe35a : 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD);
      root.add(sp);
      scene.tweens.add({ targets: sp, x: W / 2 + Math.cos(a) * d, y: cy0 + Math.sin(a) * d, alpha: 0, scale: 0.3, duration: Phaser.Math.Between(450, 750), ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    scene.tweens.add({ targets: title, alpha: 1, scale: titleK, duration: 360, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: sub, alpha: 1, delay: 140, duration: 260 });
    scene.tweens.add({ targets: glow, alpha: 0.45, duration: 500 });
    layCards();
  };
  sfx(scene, 'equipar');
  scene.tweens.add({ targets: glow, alpha: 1, duration: 400 });
  scene.tweens.add({ targets: boxC, scale: 1, duration: 420, ease: 'Back.easeOut' });
  const shakes: Phaser.Types.Tweens.TweenBuilderConfig[] = [];
  [5, 8, 12].forEach((amp, k) => {
    shakes.push({ targets: boxC, angle: -amp, duration: 55, delay: k === 0 ? 0 : 120 });
    shakes.push({ targets: boxC, angle: amp, duration: 70 });
    shakes.push({ targets: boxC, angle: 0, duration: 55 });
  });
  scene.time.delayedCall(460, () => {
    if (!root.active) return;
    scene.tweens.chain({ tweens: shakes, onComplete: open });
  });

  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 220 });
  dark.on('pointerup', () => {
    if (!ready) return;
    ready = false;
    scene.tweens.add({ targets: root, alpha: 0, duration: 200, onComplete: () => { root.destroy(); onDone(); } });
  });
}
